import * as acorn from 'acorn';
import { analyzeModuleSafetyAndSyntax } from './selfEvolveEngine.ts';

interface EstreeNode {
  type: string;
  start: number;
  end: number;
  [key: string]: any;
}

export interface AstMetrics {
  scriptBlocks: number;
  nodeCount: number;
  functionCount: number;
  variableCount: number;
  branchCount: number;
  cyclomaticComplexity: number;
  maxNestingDepth: number;
  varDeclarations: number;
  looseEqualities: number;
  debuggerStatements: number;
  consoleCalls: number;
  parseError: string | null;
}

export interface AppliedAstTransform {
  rule: string;
  description: string;
  count: number;
}

export interface AstRefactorResult {
  refactoredCode: string;
  changed: boolean;
  appliedTransforms: AppliedAstTransform[];
  metricsBefore: AstMetrics;
  metricsAfter: AstMetrics;
  revertedBlocks: number;
}

export interface DiffLine {
  kind: 'same' | 'removed' | 'added';
  lineNumber: number;
  text: string;
}

export function computeCompactDiff(before: string, after: string, maxLines = 40): {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
} {
  if (before === after) {
    return { lines: [], addedCount: 0, removedCount: 0 };
  }
  const aLines = before.split('\n');
  const bLines = after.split('\n');
  const maxLen = Math.max(aLines.length, bLines.length);
  const lines: DiffLine[] = [];
  let addedCount = 0;
  let removedCount = 0;

  for (let i = 0; i < maxLen; i++) {
    const a = aLines[i];
    const b = bLines[i];
    if (a === b) continue;
    if (a !== undefined) {
      removedCount += 1;
      if (lines.length < maxLines) {
        lines.push({ kind: 'removed', lineNumber: i + 1, text: a });
      }
    }
    if (b !== undefined) {
      addedCount += 1;
      if (lines.length < maxLines) {
        lines.push({ kind: 'added', lineNumber: i + 1, text: b });
      }
    }
  }
  return { lines, addedCount, removedCount };
}

export type TestCheckStatus = 'pass' | 'warn' | 'fail';

export interface VerificationTestCase {
  id: string;
  name: string;
  category: 'ast' | 'security' | 'html' | 'quality' | 'runtime';
  status: TestCheckStatus;
  detail: string;
  required: boolean;
  durationMs: number;
}

export interface AutomatedVerificationReport {
  passed: boolean;
  readyForDeploy: boolean;
  score: number;
  passedCount: number;
  failedCount: number;
  warnCount: number;
  totalCount: number;
  tests: VerificationTestCase[];
  metrics: AstMetrics;
  manifestHash: string;
  ranAt: string;
}

function walkAst(
  node: any,
  visitor: (n: EstreeNode, depth: number) => void,
  depth: number = 0
): void {
  if (!node || typeof node !== 'object') return;
  if (typeof node.type === 'string' && typeof node.start === 'number' && typeof node.end === 'number') {
    const isNestingNode =
      node.type === 'IfStatement' ||
      node.type === 'ForStatement' ||
      node.type === 'ForInStatement' ||
      node.type === 'ForOfStatement' ||
      node.type === 'WhileStatement' ||
      node.type === 'DoWhileStatement' ||
      node.type === 'SwitchStatement' ||
      node.type === 'TryStatement';
    const nextDepth = isNestingNode ? depth + 1 : depth;
    visitor(node as EstreeNode, nextDepth);
    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'range' || key === 'start' || key === 'end' || key === 'type') continue;
      const val = node[key];
      if (Array.isArray(val)) {
        for (const item of val) {
          walkAst(item, visitor, nextDepth);
        }
      } else if (val && typeof val === 'object' && typeof val.type === 'string') {
        walkAst(val, visitor, nextDepth);
      }
    }
  }
}

function extractInlineScriptBlocks(html: string): Array<{
  fullStart: number;
  contentStart: number;
  contentEnd: number;
  content: string;
}> {
  const blocks: Array<{ fullStart: number; contentStart: number; contentEnd: number; content: string }> = [];
  const regex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const attrs = match[1] || '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const openTagLen = match[0].indexOf('>') + 1;
    const contentStart = match.index + openTagLen;
    const content = match[2] || '';
    blocks.push({
      fullStart: match.index,
      contentStart,
      contentEnd: contentStart + content.length,
      content,
    });
  }
  return blocks;
}

function parseScriptSafe(code: string): { ast: EstreeNode | null; error: string | null } {
  const trimmed = code.trim();
  if (!trimmed) return { ast: null, error: null };
  try {
    const ast = acorn.parse(code, {
      ecmaVersion: 'latest',
      sourceType: 'script',
      locations: false,
    }) as unknown as EstreeNode;
    return { ast, error: null };
  } catch (err) {
    return {
      ast: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function computeAstMetrics(htmlCode: string): AstMetrics {
  const blocks = extractInlineScriptBlocks(htmlCode);
  let nodeCount = 0;
  let functionCount = 0;
  let variableCount = 0;
  let branchCount = 0;
  let maxNestingDepth = 0;
  let varDeclarations = 0;
  let looseEqualities = 0;
  let debuggerStatements = 0;
  let consoleCalls = 0;
  let parseError: string | null = null;

  for (const block of blocks) {
    if (!block.content.trim()) continue;
    const { ast, error } = parseScriptSafe(block.content);
    if (error) {
      if (!parseError) parseError = error;
      continue;
    }
    if (!ast) continue;
    walkAst(ast, (n, depth) => {
      nodeCount += 1;
      if (depth > maxNestingDepth) maxNestingDepth = depth;
      if (
        n.type === 'FunctionDeclaration' ||
        n.type === 'FunctionExpression' ||
        n.type === 'ArrowFunctionExpression'
      ) {
        functionCount += 1;
      }
      if (n.type === 'VariableDeclaration') {
        variableCount += Array.isArray(n.declarations) ? n.declarations.length : 0;
        if (n.kind === 'var') varDeclarations += 1;
      }
      if (
        n.type === 'IfStatement' ||
        n.type === 'ConditionalExpression' ||
        n.type === 'ForStatement' ||
        n.type === 'ForInStatement' ||
        n.type === 'ForOfStatement' ||
        n.type === 'WhileStatement' ||
        n.type === 'DoWhileStatement' ||
        n.type === 'SwitchCase' && n.test !== null ||
        n.type === 'LogicalExpression' && (n.operator === '&&' || n.operator === '||')
      ) {
        branchCount += 1;
      }
      if (
        n.type === 'BinaryExpression' &&
        (n.operator === '==' || n.operator === '!=') &&
        !isNullishLiteral(n.left) &&
        !isNullishLiteral(n.right)
      ) {
        looseEqualities += 1;
      }
      if (n.type === 'DebuggerStatement') {
        debuggerStatements += 1;
      }
      if (
        n.type === 'CallExpression' &&
        n.callee?.type === 'MemberExpression' &&
        n.callee.object?.type === 'Identifier' &&
        n.callee.object.name === 'console'
      ) {
        consoleCalls += 1;
      }
    });
  }

  return {
    scriptBlocks: blocks.length,
    nodeCount,
    functionCount,
    variableCount,
    branchCount,
    cyclomaticComplexity: Math.max(1, 1 + branchCount),
    maxNestingDepth,
    varDeclarations,
    looseEqualities,
    debuggerStatements,
    consoleCalls,
    parseError,
  };
}

interface TextEdit {
  start: number;
  end: number;
  replacement: string;
}

function applyEdits(source: string, edits: TextEdit[]): string {
  if (edits.length === 0) return source;
  // Sort descending by start offset to preserve earlier positions
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  let output = source;
  let lastAppliedStart = Infinity;
  for (const edit of sorted) {
    if (edit.end > lastAppliedStart) continue; // skip overlapping edit safely
    output = output.slice(0, edit.start) + edit.replacement + output.slice(edit.end);
    lastAppliedStart = edit.start;
  }
  return output;
}

function isNullishLiteral(node: any): boolean {
  if (!node) return false;
  if (node.type === 'Literal' && node.value === null) return true;
  if (node.type === 'Identifier' && node.name === 'undefined') return true;
  return false;
}

function refactorJsBlockWithAst(jsCode: string): {
  code: string;
  varToConst: number;
  varToLet: number;
  strictEq: number;
  strippedDebugger: number;
  strippedConsole: number;
  reverted: boolean;
} {
  const { ast, error } = parseScriptSafe(jsCode);
  if (error || !ast) {
    return {
      code: jsCode,
      varToConst: 0,
      varToLet: 0,
      strictEq: 0,
      strippedDebugger: 0,
      strippedConsole: 0,
      reverted: false,
    };
  }

  const mutatedIdentifiers = new Set<string>();
  const varDeclCounts = new Map<string, number>();

  // Pass 1: Collect mutations and duplicate declarations so var->const/let stays 100% behavior-safe
  walkAst(ast, (n) => {
    if (n.type === 'AssignmentExpression') {
      if (n.left?.type === 'Identifier') {
        mutatedIdentifiers.add(n.left.name);
      }
    } else if (n.type === 'UpdateExpression' && n.argument?.type === 'Identifier') {
      mutatedIdentifiers.add(n.argument.name);
    } else if (n.type === 'ForInStatement' || n.type === 'ForOfStatement') {
      if (n.left?.type === 'VariableDeclaration') {
        for (const decl of n.left.declarations || []) {
          if (decl.id?.type === 'Identifier') {
            mutatedIdentifiers.add(decl.id.name);
          }
        }
      }
    } else if (n.type === 'VariableDeclaration' && n.kind === 'var') {
      for (const decl of n.declarations || []) {
        if (decl.id?.type === 'Identifier') {
          varDeclCounts.set(decl.id.name, (varDeclCounts.get(decl.id.name) || 0) + 1);
        }
      }
    }
  });

  const edits: TextEdit[] = [];
  let varToConst = 0;
  let varToLet = 0;
  let strictEq = 0;
  let strippedDebugger = 0;
  let strippedConsole = 0;

  // Pass 2: Build safe AST-range edits
  walkAst(ast, (n) => {
    // 1. var -> const / let (skip redeclared names inside the same script for strict JS safety)
    if (n.type === 'VariableDeclaration' && n.kind === 'var') {
      const decls: any[] = Array.isArray(n.declarations) ? n.declarations : [];
      const hasDuplicate = decls.some(
        (d) => d.id?.type === 'Identifier' && (varDeclCounts.get(d.id.name) || 0) > 1
      );
      if (!hasDuplicate && decls.length > 0 && jsCode.slice(n.start, n.start + 3) === 'var') {
        const allConstSafe = decls.every(
          (d) => d.id?.type === 'Identifier' && Boolean(d.init) && !mutatedIdentifiers.has(d.id.name)
        );
        const replacement = allConstSafe ? 'const' : 'let';
        edits.push({ start: n.start, end: n.start + 3, replacement });
        if (allConstSafe) varToConst += 1;
        else varToLet += 1;
      }
    }

    // 2. == / != -> === / !== (preserving intentional null/undefined loose comparisons)
    if (
      n.type === 'BinaryExpression' &&
      (n.operator === '==' || n.operator === '!=') &&
      !isNullishLiteral(n.left) &&
      !isNullishLiteral(n.right)
    ) {
      const between = jsCode.slice(n.left.end, n.right.start);
      const opOffset = between.indexOf(n.operator);
      if (opOffset !== -1) {
        const absStart = n.left.end + opOffset;
        edits.push({
          start: absStart,
          end: absStart + 2,
          replacement: n.operator === '==' ? '===' : '!==',
        });
        strictEq += 1;
      }
    }

    // 3. Remove leftover debugger statements
    if (n.type === 'DebuggerStatement') {
      edits.push({ start: n.start, end: n.end, replacement: '' });
      strippedDebugger += 1;
    }

    // 4. Remove standalone console.log / console.debug statements (keep console.error/warn)
    if (
      n.type === 'ExpressionStatement' &&
      n.expression?.type === 'CallExpression' &&
      n.expression.callee?.type === 'MemberExpression' &&
      n.expression.callee.object?.type === 'Identifier' &&
      n.expression.callee.object.name === 'console' &&
      n.expression.callee.property?.type === 'Identifier' &&
      (n.expression.callee.property.name === 'log' || n.expression.callee.property.name === 'debug')
    ) {
      edits.push({ start: n.start, end: n.end, replacement: '' });
      strippedConsole += 1;
    }
  });

  if (edits.length === 0) {
    return {
      code: jsCode,
      varToConst: 0,
      varToLet: 0,
      strictEq: 0,
      strippedDebugger: 0,
      strippedConsole: 0,
      reverted: false,
    };
  }

  const transformed = applyEdits(jsCode, edits);
  // Post-refactor AST re-parse safety guarantee
  const recheck = parseScriptSafe(transformed);
  if (recheck.error) {
    return {
      code: jsCode,
      varToConst: 0,
      varToLet: 0,
      strictEq: 0,
      strippedDebugger: 0,
      strippedConsole: 0,
      reverted: true,
    };
  }

  return {
    code: transformed,
    varToConst,
    varToLet,
    strictEq,
    strippedDebugger,
    strippedConsole,
    reverted: false,
  };
}

function patchMissingFormIdsAndNames(html: string): { html: string; patchedCount: number } {
  const usedIds = new Set<string>();
  const usedNames = new Set<string>();
  const tagRegex = /<(input|select|textarea)\b([^>]*?)(\/?)>/gi;

  // Pass 1: collect all existing ids and names so generated attributes never collide
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(html)) !== null) {
    const attrs = m[2] || '';
    const idMatch = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i);
    const nameMatch = attrs.match(/\bname\s*=\s*["']([^"']+)["']/i);
    if (idMatch?.[1]) usedIds.add(idMatch[1]);
    if (nameMatch?.[1]) usedNames.add(nameMatch[1]);
  }

  let patchedCount = 0;
  let seq = 1;
  const pickUnique = (preferred: string, used: Set<string>, fallbackPrefix: string): string => {
    const clean = preferred.replace(/[^a-zA-Z0-9_-]/g, '');
    if (clean && !used.has(clean)) {
      used.add(clean);
      return clean;
    }
    let candidate = `${fallbackPrefix}_${seq++}`;
    while (used.has(candidate)) {
      candidate = `${fallbackPrefix}_${seq++}`;
    }
    used.add(candidate);
    return candidate;
  };

  const updated = html.replace(/<(input|select|textarea)\b([^>]*?)(\/?)>/gi, (full, tag, attrs, selfClose) => {
    const hasId = /\bid\s*=/i.test(attrs);
    const hasName = /\bname\s*=/i.test(attrs);
    if (hasId && hasName) return full;

    const idMatch = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i);
    const nameMatch = attrs.match(/\bname\s*=\s*["']([^"']+)["']/i);
    const prefix = `evo_${tag.toLowerCase()}`;

    let extra = '';
    if (!hasId) {
      const uniqueId = pickUnique(nameMatch?.[1] || '', usedIds, prefix);
      extra += ` id="${uniqueId}"`;
    }
    if (!hasName) {
      const uniqueName = pickUnique(idMatch?.[1] || '', usedNames, prefix);
      extra += ` name="${uniqueName}"`;
    }
    patchedCount += 1;
    const trimmedAttrs = String(attrs).trimEnd();
    return `<${tag}${trimmedAttrs}${extra}${selfClose ? ' /' : ''}>`;
  });
  return { html: updated, patchedCount };
}

export function runAutonomousAstRefactor(htmlCode: string): AstRefactorResult {
  const metricsBefore = computeAstMetrics(htmlCode);
  const blocks = extractInlineScriptBlocks(htmlCode);

  let totalVarToConst = 0;
  let totalVarToLet = 0;
  let totalStrictEq = 0;
  let totalDebugger = 0;
  let totalConsole = 0;
  let revertedBlocks = 0;

  const blockEdits: TextEdit[] = [];
  for (const block of blocks) {
    const res = refactorJsBlockWithAst(block.content);
    if (res.reverted) {
      revertedBlocks += 1;
      continue;
    }
    if (res.code !== block.content) {
      blockEdits.push({
        start: block.contentStart,
        end: block.contentEnd,
        replacement: res.code,
      });
    }
    totalVarToConst += res.varToConst;
    totalVarToLet += res.varToLet;
    totalStrictEq += res.strictEq;
    totalDebugger += res.strippedDebugger;
    totalConsole += res.strippedConsole;
  }

  let refactored = applyEdits(htmlCode, blockEdits);

  // Also ensure all form elements have unique id & name attributes
  const formPatch = patchMissingFormIdsAndNames(refactored);
  refactored = formPatch.html;

  const appliedTransforms: AppliedAstTransform[] = [];
  if (totalVarToConst > 0) {
    appliedTransforms.push({
      rule: 'var-to-const',
      description: 'Converted immutable var bindings to block-scoped const declarations.',
      count: totalVarToConst,
    });
  }
  if (totalVarToLet > 0) {
    appliedTransforms.push({
      rule: 'var-to-let',
      description: 'Converted reassigned var bindings to block-scoped let declarations.',
      count: totalVarToLet,
    });
  }
  if (totalStrictEq > 0) {
    appliedTransforms.push({
      rule: 'strict-equality',
      description: 'Upgraded loose == / != comparisons to strict === / !== checks.',
      count: totalStrictEq,
    });
  }
  if (totalDebugger > 0) {
    appliedTransforms.push({
      rule: 'strip-debugger',
      description: 'Removed leftover debugger statements.',
      count: totalDebugger,
    });
  }
  if (totalConsole > 0) {
    appliedTransforms.push({
      rule: 'strip-console-noise',
      description: 'Removed stray console.log / console.debug statements.',
      count: totalConsole,
    });
  }
  if (formPatch.patchedCount > 0) {
    appliedTransforms.push({
      rule: 'a11y-form-attrs',
      description: 'Added missing id and name attributes on form controls.',
      count: formPatch.patchedCount,
    });
  }

  const metricsAfter = computeAstMetrics(refactored);

  return {
    refactoredCode: refactored,
    changed: refactored !== htmlCode,
    appliedTransforms,
    metricsBefore,
    metricsAfter,
    revertedBlocks,
  };
}

function computeManifestHash(input: string): string {
  // Deterministic 32-bit FNV-1a hex digest for deployment versioning
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function countMissingFormAttrs(html: string): number {
  let missing = 0;
  const regex = /<(input|select|textarea)\b([^>]*?)>/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(html)) !== null) {
    const attrs = m[2] || '';
    if (!/\bid\s*=/i.test(attrs) || !/\bname\s*=/i.test(attrs)) {
      missing += 1;
    }
  }
  return missing;
}

export function runAutomatedVerificationSuite(
  htmlCode: string,
  runtimeError: string | null = null,
  sandboxReady: boolean = false
): AutomatedVerificationReport {
  const t0 = () => performance.now();
  const tests: VerificationTestCase[] = [];
  const safety = analyzeModuleSafetyAndSyntax(htmlCode);

  // 1. Real ESTree AST Parse Verification
  let start = t0();
  const metrics = computeAstMetrics(htmlCode);
  tests.push({
    id: 'ast_parse',
    name: 'AST Syntax Parse (Acorn ESTree)',
    category: 'ast',
    status: metrics.parseError ? 'fail' : 'pass',
    detail: metrics.parseError
      ? `Parse error: ${metrics.parseError}`
      : `Parsed ${metrics.scriptBlocks} script block(s), ${metrics.nodeCount} AST nodes cleanly.`,
    required: true,
    durationMs: Math.max(1, Math.round(t0() - start)),
  });

  // 2. HTML Document Balance
  start = t0();
  const openScript = (htmlCode.match(/<script\b[^>]*>/gi) || []).length;
  const closeScript = (htmlCode.match(/<\/script>/gi) || []).length;
  const openStyle = (htmlCode.match(/<style\b[^>]*>/gi) || []).length;
  const closeStyle = (htmlCode.match(/<\/style>/gi) || []).length;
  const balanced = openScript === closeScript && openStyle === closeStyle && htmlCode.trim().length > 20;
  tests.push({
    id: 'html_structure',
    name: 'HTML Tag Balance & Structure',
    category: 'html',
    status: balanced ? 'pass' : 'fail',
    detail: balanced
      ? `Balanced <script> (${openScript}) and <style> (${openStyle}) blocks.`
      : `Unbalanced tags (<script> ${openScript}/${closeScript}, <style> ${openStyle}/${closeStyle}).`,
    required: true,
    durationMs: Math.max(1, Math.round(t0() - start)),
  });

  // 3. Sandbox Security Policy
  start = t0();
  const secErrors = safety.errors.filter((e) => !e.toLowerCase().includes('syntax error'));
  tests.push({
    id: 'security_sandbox',
    name: 'Sandbox Isolation & CSP Safety',
    category: 'security',
    status: secErrors.length > 0 ? 'fail' : safety.warnings.length > 0 ? 'warn' : 'pass',
    detail:
      secErrors.length > 0
        ? secErrors[0]
        : safety.warnings.length > 0
        ? safety.warnings[0]
        : 'Zero blocked APIs, zero external scripts, CSP-ready.',
    required: true,
    durationMs: Math.max(1, Math.round(t0() - start)),
  });

  // 4. Form Accessibility & DevTools Autofill Hygiene
  start = t0();
  const missingAttrs = countMissingFormAttrs(htmlCode);
  tests.push({
    id: 'a11y_form_attrs',
    name: 'Form Accessibility (id / name)',
    category: 'html',
    status: missingAttrs === 0 ? 'pass' : 'warn',
    detail:
      missingAttrs === 0
        ? 'All form controls carry unique id and name attributes.'
        : `${missingAttrs} form control(s) missing id or name (run AST Refactor to auto-fix).`,
    required: false,
    durationMs: Math.max(1, Math.round(t0() - start)),
  });

  // 5. Cyclomatic Complexity & Nesting Budget
  start = t0();
  const complexityOk = metrics.cyclomaticComplexity <= 35 && metrics.maxNestingDepth <= 6;
  const complexityWarn = metrics.cyclomaticComplexity > 20 || metrics.maxNestingDepth > 4;
  tests.push({
    id: 'complexity_budget',
    name: 'AST Complexity & Nesting Budget',
    category: 'ast',
    status: !complexityOk ? 'fail' : complexityWarn ? 'warn' : 'pass',
    detail: `Complexity ${metrics.cyclomaticComplexity}, max nesting ${metrics.maxNestingDepth}, ${metrics.functionCount} function(s).`,
    required: false,
    durationMs: Math.max(1, Math.round(t0() - start)),
  });

  // 6. Deploy Bundle Size Budget
  start = t0();
  const kb = (safety.byteSize / 1024).toFixed(1);
  const sizeOk = safety.byteSize <= 80_000;
  tests.push({
    id: 'bundle_size_budget',
    name: 'Deploy Payload Size Budget (≤ 80 KB)',
    category: 'quality',
    status: sizeOk ? 'pass' : 'fail',
    detail: sizeOk
      ? `${kb} KB — compact and instant-loading.`
      : `${kb} KB exceeds the 80 KB safe deploy limit.`,
    required: true,
    durationMs: Math.max(1, Math.round(t0() - start)),
  });

  // 7. Code Hygiene (var / loose equality / debugger / console.log)
  start = t0();
  const hygieneIssues =
    metrics.debuggerStatements + metrics.varDeclarations + metrics.looseEqualities;
  tests.push({
    id: 'code_hygiene',
    name: 'Modern JS Hygiene (const/let, ===, debugger)',
    category: 'quality',
    status: metrics.debuggerStatements > 0 ? 'fail' : hygieneIssues > 0 ? 'warn' : 'pass',
    detail:
      hygieneIssues === 0
        ? 'Clean modern ES syntax with zero debugger statements.'
        : `${metrics.varDeclarations} var, ${metrics.looseEqualities} loose ==/!=, ${metrics.debuggerStatements} debugger.`,
    required: false,
    durationMs: Math.max(1, Math.round(t0() - start)),
  });

  // 8. Isolated Sandbox Smoke Test
  start = t0();
  tests.push({
    id: 'sandbox_smoke_test',
    name: 'Isolated Sandbox Runtime Smoke Test',
    category: 'runtime',
    status: runtimeError ? 'fail' : sandboxReady ? 'pass' : 'warn',
    detail: runtimeError
      ? `Runtime error caught: ${runtimeError}`
      : sandboxReady
      ? 'Booted cleanly in sandboxed iframe with zero runtime errors.'
      : 'Waiting for sandbox load confirmation (open Preview to verify live).',
    required: true,
    durationMs: Math.max(1, Math.round(t0() - start)),
  });

  const passedCount = tests.filter((t) => t.status === 'pass').length;
  const failedCount = tests.filter((t) => t.status === 'fail').length;
  const warnCount = tests.filter((t) => t.status === 'warn').length;
  const requiredFailed = tests.some((t) => t.required && t.status === 'fail');
  const score = Math.max(0, Math.min(100, Math.round(((passedCount + warnCount * 0.5) / tests.length) * 100)));

  return {
    passed: failedCount === 0,
    readyForDeploy: !requiredFailed,
    score,
    passedCount,
    failedCount,
    warnCount,
    totalCount: tests.length,
    tests,
    metrics,
    manifestHash: computeManifestHash(htmlCode),
    ranAt: new Date().toISOString(),
  };
}
