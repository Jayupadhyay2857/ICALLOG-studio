import { GoogleGenAI, Type } from '@google/genai';

let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        timeout: 30000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

function getShortErrorReason(err: unknown): string {
  if (!err) return 'Unknown error';
  const e = err as { message?: string; name?: string; cause?: { code?: string; name?: string; message?: string } };
  const causePart = e.cause?.name || e.cause?.code || e.cause?.message;
  const base = e.message || e.name || String(err);
  return causePart ? `${base} (${causePart})` : base;
}

async function withSoftTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateMentorResponse(
  userQuery: string,
  history: Array<{ role: 'user' | 'model'; parts: [{ text: string }] }>
): Promise<{ text: string; codeSnippet?: string }> {
  const client = getGeminiClient();

  if (client) {
    const modelsToTry = ['gemini-helium', 'gemini-flash-latest'];
    for (const modelName of modelsToTry) {
      try {
        const response = await client.models.generateContent({
          model: modelName,
          contents: [
            ...history,
            { role: 'user', parts: [{ text: userQuery }] },
          ],
          config: {
            systemInstruction: `You are the iCALLOG AI Mentor, Studio Assistant & Creative Companion.
You specialize in 3D WebGL (Three.js), modern web development, shaders, prompt engineering, AI image & video generation pipelines, audio synthesis, gaming emotes, and full-stack software.
You fluently understand and respond in the language the user speaks, including Hindi, Hinglish, and English.
Format your responses clearly with Markdown. If providing code, use fenced code blocks with the language specified (e.g. \`\`\`javascript, \`\`\`glsl, \`\`\`typescript).
Be friendly, direct, helpful, and concise.`,
          },
        });

        const fullText = response.text || 'I have analyzed your request.';
        
        // Extract code snippet if present
        let codeSnippet: string | undefined = undefined;
        const codeMatch = fullText.match(/```(?:[a-zA-Z]+)?\n([\s\S]*?)```/);
        if (codeMatch && codeMatch[1]) {
          codeSnippet = codeMatch[1].trim();
        }

        return { text: fullText, codeSnippet };
      } catch (err) {
        console.warn(`Gemini model ${modelName} call failed, trying next fallback:`, err);
      }
    }
  }

  // Intelligent domain-specific and multilingual mentor engine fallback
  const queryLower = userQuery.toLowerCase().trim();

  // Hindi / Hinglish Greetings & Queries
  if (
    queryLower === 'hi' ||
    queryLower === 'hello' ||
    queryLower === 'hey' ||
    queryLower.includes('namaste') ||
    queryLower.includes('kya haal') ||
    queryLower.includes('kese ho') ||
    queryLower.includes('kaise ho')
  ) {
    return {
      text: `नमस्ते! मैं आपका **iCALLOG AI Studio Mentor** हूँ। 🙏✨

मैं आपकी इस स्टूडियो में किस प्रकार मदद कर सकता हूँ?
- 🎨 **8K Image & Video Generation**: प्रॉम्प्ट कैसे लिखें और अल्ट्रा-एचडी रेंडर कैसे करें।
- 🕹️ **3D WebGL & Auto-Rigging**: 3D कैरेक्टर, बोंस (Bones) और इमोट्स (Emotes)।
- 💎 **Tokens & Passbook**: टोकन बैलेंस, रिचार्ज और ट्रांजैक्शन हिस्ट्री।
- 🎵 **Voice & Audio Synthesis**: वॉइस क्लोनिंग और ऑडियो स्पेक्ट्रम।
- 🎬 **Film Studio**: हॉलीवुड स्टाइल स्क्रिप्ट और शॉट-लिस्ट जनरेशन।

आप कोई भी सवाल पूछ सकते हैं — चाहे हिंदी में हो या इंग्लिश में!`,
    };
  }

  // Tokens / Balance / Recharge queries
  if (
    queryLower.includes('token') ||
    queryLower.includes('balance') ||
    queryLower.includes('recharge') ||
    queryLower.includes('paise') ||
    queryLower.includes('passbook') ||
    queryLower.includes('transaction')
  ) {
    return {
      text: `### 💳 iCALLOG Tokens & Account Transactions System
- **Active Balance**: अपने प्रोफ़ाइल में या टॉप हेडर में आप अपना लाइव टोकन बैलेंस देख सकते हैं।
- **Recharge**: UPI QR Code या Instant Verify द्वारा आप ₹10 से लेकर ₹200+ तक का रिचार्ज कर सकते हैं।
- **Passbook / Ledger**: अपने **Profile Modal -> Transactions & Ledger** में जाकर अपनी सभी पुरानी लेन-देन, बिलिंग रसीदें (Receipts) और CSV/TXT स्टेटमेंट डाउनलोड कर सकते हैं।
- **Token Costs**:
  - Image Render: 2 से 25 टोकन्स (240p से 8K)
  - 3D Auto-Rig: 10 टोकन्स
  - Video Generation: 15 टोकन्स
  - AI Mentor Queries: 1 टोकन (VIP/Admin के लिए असीमित)`,
    };
  }

  if (queryLower.includes('three') || queryLower.includes('3d') || queryLower.includes('rig') || queryLower.includes('bone')) {
    return {
      text: `### iCALLOG Three.js Auto-Rigging & Skeletal Hierarchy
In Three.js, skeletal animation operates through a hierarchical tree of \`THREE.Bone\` nodes linked inside a \`THREE.Skeleton\` bound to a \`THREE.SkinnedMesh\`.

Key steps for rigging:
1. Construct bone joints: root -> spine -> neck -> head, plus clavicle -> shoulder -> arm -> hand.
2. Bind bone inverse matrices with \`skeleton.calculateInverses()\`.
3. Feed \`skinIndex\` and \`skinWeight\` buffer attributes into the vertex shader.
4. Execute emote animations by rotating bone quaternions per frame:`,
      codeSnippet: `// Three.js Skeletal Emote Animation Loop
function updateDanceEmote(bones, time, emoteType) {
  const speed = 2.5;
  if (emoteType === 'floss') {
    // Fortnite Floss side-to-side arm swinging
    const sway = Math.sin(time * speed) * 0.7;
    bones.spine.rotation.z = sway * 0.3;
    bones.leftArm.rotation.x = Math.sin(time * speed) * 0.9;
    bones.rightArm.rotation.x = -Math.sin(time * speed) * 0.9;
    bones.hips.position.x = Math.cos(time * speed) * 0.2;
  } else if (emoteType === 'hype_taunt') {
    // PUBG Style Winner Taunt
    bones.rightArm.rotation.z = Math.abs(Math.sin(time * speed)) * 1.5;
    bones.head.rotation.y = Math.sin(time * speed * 0.5) * 0.4;
  }
}`,
    };
  } else if (queryLower.includes('8k') || queryLower.includes('image') || queryLower.includes('render') || queryLower.includes('prompt')) {
    return {
      text: `### 8K Ultra-HD Generative AI Pipeline
For true 8K resolution (7680x4320), high-frequency details require a two-stage latent diffusion pass followed by Real-ESRGAN tile upscale:
1. **Base Latent Generation**: 1024x1024 base canvas with high guidance scale.
2. **Latent High-Res Fix**: Denoise step at 0.35 threshold with Euler-Ancestral scheduler.
3. **Contrast-Adaptive Sharpening**: Preserves micro-skin textures, emissive cyberpunk highlights, and depth-of-field bloom.`,
      codeSnippet: `// 8K Generation Parameter Preset
const preset8K = {
  width: 7680,
  height: 4320,
  steps: 50,
  cfgScale: 8.5,
  sampler: 'DPM++ 2M Karras',
  tiling: true,
  postProcessing: ['unsharp_mask', 'chromatic_aberration_subtle', 'color_grade_teal_orange']
};`,
    };
  }

  return {
    text: `नमस्ते! मैं आपका **iCALLOG AI Studio Assistant** हूँ। 

आपका सवाल: **"${userQuery}"**

यहाँ कुछ मुख्य टूल्स और उनके इस्तेमाल की जानकारी है:
- **3D Studio**: 3D मॉडल लोड करें, ऑटो-रिग करें और फोर्टनाइट/पबजी इमोट्स चलाएं।
- **8K Image / Video Studio**: टेक्स्ट लिखकर अल्ट्रा-क्वालिटी इमेजेस और वीडियो तैयार करें।
- **Script & Film Director**: अपनी फिल्म के लिए डायलॉग्स, सीन्स और कैमरा एंगल तैयार करें।
- **Transactions & Profile**: अपने मोबाइल नंबर, कांटेक्ट इन्फो और पूरे खाते का हिसाब देखें।

आप जिस भी विषय के बारे में पूछना चाहते हैं, कृपया विस्तार से बताएं!`,
  };
}

export type UniversalEnhanceModality =
  | 'auto'
  | 'image'
  | 'video'
  | 'image_to_image'
  | 'image_to_video'
  | 'video_to_image'
  | 'video_to_video'
  | 'music'
  | 'document'
  | '3d'
  | 'voice'
  | 'film'
  | 'all';

export interface ChainOfThoughtStep {
  step: number;
  title: string;
  icon: string;
  thought: string;
}

export interface EnhancedPromptResult {
  enhancedPrompt: string;
  modality: UniversalEnhanceModality;
  targetStudio: string;
  tags: string[];
  suggestedSettings: Record<string, any>;
  explanation: string;
  detectedModality?: UniversalEnhanceModality;
  confidenceScore?: number;
  chainOfThought?: ChainOfThoughtStep[];
}

export function normalizeModality(type: string): { modality: UniversalEnhanceModality; targetStudio: string } {
  const t = (type || 'auto').toLowerCase().trim();
  if (t === 'auto' || t === 'detect' || t === 'smart') {
    return { modality: 'auto', targetStudio: 'image_studio' };
  }
  if (t === 'image' || t === 'img' || t === 'photo') {
    return { modality: 'image', targetStudio: 'image_studio' };
  }
  if (t === 'video' || t === 'vid' || t === 'movie') {
    return { modality: 'video', targetStudio: 'video_audio' };
  }
  if (t.includes('image+video') || t.includes('image_to_video') || t.includes('img+vid') || t === 'img2vid') {
    return { modality: 'image_to_video', targetStudio: 'video_audio' };
  }
  if (t.includes('image+image') || t.includes('image_to_image') || t.includes('img+img') || t === 'img2img') {
    return { modality: 'image_to_image', targetStudio: 'image_studio' };
  }
  if (t.includes('video+image') || t.includes('video_to_image') || t.includes('vid+img') || t === 'vid2img') {
    return { modality: 'video_to_image', targetStudio: 'image_studio' };
  }
  if (t.includes('video+video') || t.includes('video_to_video') || t.includes('vid+vid') || t === 'vid2vid') {
    return { modality: 'video_to_video', targetStudio: 'video_audio' };
  }
  if (t === 'music' || t === 'song' || t === 'audio' || t === 'beat' || t === 'lyrics') {
    return { modality: 'music', targetStudio: 'song_studio' };
  }
  if (t === 'document' || t === 'doc' || t === 'docs' || t === 'office' || t === 'ppt' || t === 'report') {
    return { modality: 'document', targetStudio: 'office_suite' };
  }
  if (t === '3d' || t === 'mesh' || t === 'model' || t === 'rig') {
    return { modality: '3d', targetStudio: '3d_engine' };
  }
  if (t === 'voice' || t === 'speech' || t === 'voiceover' || t === 'tts') {
    return { modality: 'voice', targetStudio: 'voice_converter' };
  }
  if (t === 'film' || t === 'screenplay' || t === 'script' || t === 'direction') {
    return { modality: 'film', targetStudio: 'film_studio' };
  }
  return { modality: 'all', targetStudio: 'image_studio' };
}

export function detectModalityFromText(text: string): { modality: UniversalEnhanceModality; targetStudio: string } {
  const lower = text.toLowerCase();
  if (lower.includes('song') || lower.includes('music') || lower.includes('gaana') || lower.includes('beat') || lower.includes('lyrics') || lower.includes('dhun') || lower.includes('bpm') || lower.includes('rap')) {
    return { modality: 'music', targetStudio: 'song_studio' };
  }
  if (lower.includes('3d') || lower.includes('mesh') || lower.includes('model') || lower.includes('rig') || lower.includes('blender') || lower.includes('bone') || lower.includes('avatar')) {
    return { modality: '3d', targetStudio: '3d_engine' };
  }
  if (lower.includes('doc') || lower.includes('proposal') || lower.includes('pitch') || lower.includes('business plan') || lower.includes('contract') || lower.includes('report') || lower.includes('presentation') || lower.includes('slide')) {
    return { modality: 'document', targetStudio: 'office_suite' };
  }
  if (lower.includes('video') || lower.includes('movie') || lower.includes('film') || lower.includes('fps') || lower.includes('motion') || lower.includes('cinematic drone') || lower.includes('camera pan') || lower.includes('clip')) {
    return { modality: 'video', targetStudio: 'video_audio' };
  }
  if (lower.includes('script') || lower.includes('screenplay') || lower.includes('scene') || lower.includes('dialogue')) {
    return { modality: 'film', targetStudio: 'film_studio' };
  }
  if (lower.includes('voice') || lower.includes('voiceover') || lower.includes('narration') || lower.includes('aawaz') || lower.includes('speech')) {
    return { modality: 'voice', targetStudio: 'voice_converter' };
  }
  return { modality: 'image', targetStudio: 'image_studio' };
}

export async function enhancePrompt(
  rawPrompt: string,
  rawType: string = 'auto'
): Promise<EnhancedPromptResult> {
  let { modality, targetStudio } = normalizeModality(rawType);
  const prompt = (rawPrompt || '').trim();
  const client = getGeminiClient();

  // If modality is 'auto', detect initial preference
  if (modality === 'auto') {
    const detected = detectModalityFromText(prompt);
    modality = detected.modality;
    targetStudio = detected.targetStudio;
  }

  const modalityDirectives: Record<string, string> = {
    image: `Craft a world-class 8K photorealistic image generation prompt. Include: primary subject details, lighting (volumetric, chiaroscuro, golden hour, rim light), camera lens (e.g. 85mm f/1.4, macro), environment textures (raindrops, micro-skin, metallic sheen), composition, and color grading.`,
    video: `Craft a cinematic text-to-video prompt. Include: camera trajectory (dolly-in, orbital tracking, FPV drone dive), movement dynamics, physical interactions, atmospheric particle effects, lighting shifts, 60fps high temporal coherence, and cinematic pacing.`,
    image_to_image: `Craft an image-to-image fusion & style transfer prompt. Specify: source geometry and subject feature retention, target art style integration, color palette harmonization, texture blending, and high-frequency detailing.`,
    image_to_video: `Craft an image-to-video motion animation prompt. Specify: start frame anchor, camera parallax depth shift, fluid physical animations (hair, clothing, wind, water, smoke, wheel spins), velocity ramp, and dynamic environmental transitions.`,
    video_to_image: `Craft a video-to-image frame extraction & cinematic remaster prompt. Specify: freezing the peak dramatic moment, motion deblurring, HDR color grading, extreme fine textures, and poster-art composition.`,
    video_to_video: `Craft a video-to-video continuity & scene transition prompt. Specify: matching visual flow between clips, seamless spatial or temporal morphing, color LUT matching, camera momentum preservation, and audio-reactive pacing.`,
    music: `Craft an AI music & audio production prompt. Specify: musical genre, exact BPM tempo, key signature, instrumentation (Moog analog bass, 808 sub, Fender Stratocaster, orchestral strings, acoustic guitar), vocal style/lyrics theme, and studio mixing vibe (reverb, compression, analog tape warmth).`,
    document: `Craft an executive professional document prompt. Specify: document title, executive summary, structured numbered sections, business/technical depth, quantitative metrics placeholders, and persuasive professional rhetoric.`,
    '3d': `Craft a 3D model & mesh synthesis prompt. Specify: clean quad-based topology, polycount budget (e.g. 25k-45k verts), PBR material properties (Albedo, Roughness, Metalness, Normal maps), subsurface scattering, and humanoid bone armature joint alignment.`,
    voice: `Craft an AI voiceover & vocal synthesis prompt. Specify: vocal timbre (warm baritone, expressive narration, corporate confident), emotional inflection, speaking pace, dramatic pauses, breath markers (<breath>, <pause>), and studio acoustic treatment.`,
    film: `Craft a Hollywood-level screenplay scene prompt. Specify: scene slugline (INT./EXT.), atmospheric visual action in present tense, character motivations, intense dialogue, sound effect cues, and camera lens angle.`,
    all: `Craft a universal multi-modal creative prompt that gives a master vision across visual imagery, video motion, 3D spatial design, atmospheric soundtrack, and narrative copy.`,
  };

  const specificDirective = modalityDirectives[modality] || modalityDirectives.image;

  if (client && prompt) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-helium',
        contents: `You are the master AI Prompt Architect & Multi-Modal Director of iCALLOG Creative Studio.
The user provided this raw idea or query (which may be in Hindi, Hinglish, or English): "${prompt}".
Requested Mode: "${rawType}" (if 'auto', classify the user's intent to the most suitable modality among: image, video, image_to_video, image_to_image, video_to_image, video_to_video, music, document, 3d, voice, film, all).

Apply an advanced 4-step Chain-of-Thought (CoT) prompt engineering pattern:
Step 1 [🧠 Intent Extraction]: Identify the core creative subject, emotional vibe, and unspoken user intent.
Step 2 [🎨 Stylistic & Artistic Framing]: Determine lighting, camera optics, acoustic vibes, or structural format.
Step 3 [⚙️ Technical Calibration]: Apply precision resolution (8K, 60fps, 124 BPM, 35k quad polycount, Hollywood Courier sluglines, etc.).
Step 4 [💎 Master Prompt Synthesis]: Compile the final production-ready master prompt.

Modality Directive:
${specificDirective}

Return ONLY valid JSON with this exact schema:
{
  "detectedModality": "${modality}",
  "confidenceScore": 0.98,
  "chainOfThought": [
    { "step": 1, "title": "Semantic & Intent Extraction", "icon": "🧠", "thought": "Detailed reasoning about user goal and colloquial meaning" },
    { "step": 2, "title": "Artistic & Aesthetic Framing", "icon": "🎨", "thought": "Reasoning about lighting, color grading, mood, and style" },
    { "step": 3, "title": "Technical Studio Calibration", "icon": "⚙️", "thought": "Reasoning about 8K/60fps/BPM/quad topology specs" },
    { "step": 4, "title": "Master Output Compilation", "icon": "💎", "thought": "Summary of prompt construction" }
  ],
  "enhancedPrompt": "The full, hyper-detailed master prompt",
  "explanation": "1 concise sentence in friendly language explaining key enhancements",
  "tags": ["tag1", "tag2", "tag3", "tag4"],
  "suggestedSettings": {
    "resolution": "8K",
    "aspectRatio": "16:9",
    "recommendedTool": "${targetStudio}"
  }
}`,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      if (parsed.enhancedPrompt) {
        const finalModality = (parsed.detectedModality as UniversalEnhanceModality) || modality;
        const norm = normalizeModality(finalModality);
        return {
          enhancedPrompt: parsed.enhancedPrompt,
          modality: finalModality,
          targetStudio: norm.targetStudio,
          detectedModality: finalModality,
          confidenceScore: typeof parsed.confidenceScore === 'number' ? parsed.confidenceScore : 0.98,
          chainOfThought: Array.isArray(parsed.chainOfThought) ? parsed.chainOfThought : [
            { step: 1, title: 'Semantic & Intent Extraction', icon: '🧠', thought: `Decoded core subject "${prompt.slice(0, 30)}" with semantic context.` },
            { step: 2, title: 'Artistic & Aesthetic Framing', icon: '🎨', thought: `Framed with volumetric atmospheric lighting, depth of field, and stylistic color palette.` },
            { step: 3, title: 'Technical Studio Calibration', icon: '⚙️', thought: `Calibrated for ${finalModality} engine parameters.` },
            { step: 4, title: 'Master Output Compilation', icon: '💎', thought: `Compiled comprehensive production-grade prompt.` },
          ],
          tags: Array.isArray(parsed.tags) ? parsed.tags : ['8K', 'Masterpiece', finalModality],
          suggestedSettings: parsed.suggestedSettings || { resolution: '8K', aspectRatio: '16:9' },
          explanation: parsed.explanation || `Optimized for ${finalModality} generation using Chain-of-Thought pipeline.`,
        };
      }
    } catch (err: unknown) {
      console.warn('Gemini enhancePrompt fallback:', err);
    }
  }

  // Intelligent Fallback with Chain-of-Thought structure for all modalities
  const fallbackCoT: ChainOfThoughtStep[] = [
    { step: 1, title: 'Semantic & Intent Extraction', icon: '🧠', thought: `Parsed input concept: "${prompt.slice(0, 40)}" across Hindi/English vocabularies.` },
    { step: 2, title: 'Artistic & Aesthetic Framing', icon: '🎨', thought: `Injected cinematic composition, high-contrast dynamic range, and ambient textures.` },
    { step: 3, title: 'Technical Studio Calibration', icon: '⚙️', thought: `Assigned optimal fidelity flags for ${modality} pipeline.` },
    { step: 4, title: 'Master Output Compilation', icon: '💎', thought: `Synthesized master prompt with negative space and focus clarity.` },
  ];

  const fallbackBuilders: Record<string, () => EnhancedPromptResult> = {
    image: () => ({
      enhancedPrompt: `${prompt}, 8K Ultra-HD resolution, volumetric cinematic lighting, octane render, Unreal Engine 5 aesthetic, hyper-detailed skin and surface textures, 35mm f/1.4 lens, award-winning cinematography, photorealistic reflections`,
      modality: 'image',
      targetStudio: 'image_studio',
      detectedModality: 'image',
      confidenceScore: 0.95,
      chainOfThought: fallbackCoT,
      tags: ['8K', 'Photorealistic', 'OctaneRender', 'Cinematic'],
      suggestedSettings: { resolution: '8K', aspectRatio: '16:9', steps: 40 },
      explanation: 'Injected volumetric lighting, 35mm lens depth, and 8K surface textures via Chain-of-Thought.',
    }),
    video: () => ({
      enhancedPrompt: `Cinematic high-motion capture: ${prompt}. Dynamic tracking camera with subtle dolly zoom, volumetric haze, atmospheric particle physics, 60 FPS smooth motion blur, ACES Filmic color grade, Hollywood blockbuster cinematography`,
      modality: 'video',
      targetStudio: 'video_audio',
      detectedModality: 'video',
      confidenceScore: 0.94,
      chainOfThought: fallbackCoT,
      tags: ['60FPS', 'CinematicMotion', 'DollyZoom', 'ACESFilmic'],
      suggestedSettings: { resolution: '8K', fps: 60, duration: '15s' },
      explanation: 'Added camera dolly kinematics, atmospheric particles, and 60fps temporal smoothness.',
    }),
    image_to_image: () => ({
      enhancedPrompt: `High-fidelity neural style transfer & image fusion: Retaining the core anatomical structure and subject silhouette of the base image while applying ${prompt}. Harmonized color balance, seamless edge blending, enhanced PBR surface micro-details, pristine 8K fidelity`,
      modality: 'image_to_image',
      targetStudio: 'image_studio',
      detectedModality: 'image_to_image',
      confidenceScore: 0.92,
      chainOfThought: fallbackCoT,
      tags: ['StyleTransfer', 'ImageFusion', 'GeometryRetention', 'PBR'],
      suggestedSettings: { strength: 0.65, resolution: '8K' },
      explanation: 'Preserves base image geometry while infusing target style and textures.',
    }),
    image_to_video: () => ({
      enhancedPrompt: `Fluid cinematic animation from still frame: ${prompt}. Starting from the keyframe image, initiating smooth parallax camera pan, natural wind dynamics on fabric and hair, ambient environmental lighting shifts, realistic physics simulation, 60fps`,
      modality: 'image_to_video',
      targetStudio: 'video_audio',
      detectedModality: 'image_to_video',
      confidenceScore: 0.93,
      chainOfThought: fallbackCoT,
      tags: ['ParallaxMotion', 'KeyframeAnimation', 'FluidDynamics'],
      suggestedSettings: { motionIntensity: 7, duration: '15s', fps: 60 },
      explanation: 'Anchors the still image with realistic parallax camera movement and physics.',
    }),
    video_to_image: () => ({
      enhancedPrompt: `High-definition cinematic still capture: Isolating the climactic action frame from the video: ${prompt}. Motion deconvolution, crystal clear focal sharpness, 8K remastering, high dynamic range chiaroscuro, poster-art visual depth`,
      modality: 'video_to_image',
      targetStudio: 'image_studio',
      detectedModality: 'video_to_image',
      confidenceScore: 0.91,
      chainOfThought: fallbackCoT,
      tags: ['FrameIsolation', 'Deconvolution', '8KStill', 'HDR'],
      suggestedSettings: { resolution: '8K', remasterMode: 'HDR' },
      explanation: 'Isolates and remasters the key action frame into an 8K cinematic still.',
    }),
    video_to_video: () => ({
      enhancedPrompt: `Seamless video sequence continuity and multi-clip blend: ${prompt}. Matching camera motion vectors, continuous teal-and-amber cinematic color grading, smooth temporal morph transitions, preserved subject velocities, synchronized tempo`,
      modality: 'video_to_video',
      targetStudio: 'video_audio',
      detectedModality: 'video_to_video',
      confidenceScore: 0.90,
      chainOfThought: fallbackCoT,
      tags: ['VideoSequence', 'MorphTransition', 'ColorLUTMatch'],
      suggestedSettings: { transition: 'MorphFlow', fps: 60 },
      explanation: 'Synchronizes camera vectors and color grading for seamless multi-clip continuity.',
    }),
    music: () => ({
      enhancedPrompt: `High-production studio audio track: ${prompt}. 124 BPM, expressive melodic progression, analog Moog sub-bass, atmospheric ambient reverb, crisp layered percussion, modern stereo master, punchy sidechain dynamics`,
      modality: 'music',
      targetStudio: 'song_studio',
      detectedModality: 'music',
      confidenceScore: 0.96,
      chainOfThought: fallbackCoT,
      tags: ['124BPM', 'StereoMaster', 'SubBass', 'StudioMix'],
      suggestedSettings: { bpm: 124, key: 'C Minor', reverb: '0.6' },
      explanation: 'Added studio arrangement specs, BPM tempo, sub-bass, and stereo mix guidelines.',
    }),
    document: () => ({
      enhancedPrompt: `Comprehensive executive document: ${prompt}. Structured into Executive Summary, Strategic Market Analysis, Core Technical Methodology, Quantitative Impact Projections, and Actionable Recommendations with professional corporate typography`,
      modality: 'document',
      targetStudio: 'office_suite',
      detectedModality: 'document',
      confidenceScore: 0.95,
      chainOfThought: fallbackCoT,
      tags: ['ExecutiveDoc', 'StrategicAnalysis', 'ProfessionalFormat'],
      suggestedSettings: { format: 'Executive_Report', typography: 'Modern_Sans' },
      explanation: 'Structured into an executive-ready report with professional corporate headers.',
    }),
    '3d': () => ({
      enhancedPrompt: `PBR Game-Ready 3D Asset: ${prompt}. Clean quad-based subdivision topology (35,000 vertices), non-overlapping UV layout, high-frequency normal and displacement maps, calibrated roughness/metallic channels, ready for humanoid skeletal rigging`,
      modality: '3d',
      targetStudio: '3d_engine',
      detectedModality: '3d',
      confidenceScore: 0.94,
      chainOfThought: fallbackCoT,
      tags: ['QuadTopology', 'PBRMaterials', 'RigReady', '35kVerts'],
      suggestedSettings: { polyCount: '35,000', format: 'GLTF_Binary' },
      explanation: 'Optimized with quad subdivision topology, PBR maps, and bone-rig readiness.',
    }),
    voice: () => ({
      enhancedPrompt: `Professional studio voiceover: ${prompt}. Rich resonant vocal timbre, confident conversational pacing, subtle emotional inflection, natural breath markers (<breath>), recorded on Neumann U87 condenser mic in sound-dampened acoustic booth`,
      modality: 'voice',
      targetStudio: 'voice_converter',
      detectedModality: 'voice',
      confidenceScore: 0.93,
      chainOfThought: fallbackCoT,
      tags: ['StudioTimbre', 'NeumannMic', 'NaturalPacing', 'AcousticBooth'],
      suggestedSettings: { voicePreset: 'Zephyr Studio', pitch: 0, denoise: true },
      explanation: 'Crafted with broadcast mic acoustics, natural breath markers, and vocal timbre.',
    }),
    film: () => ({
      enhancedPrompt: `Hollywood Industry Screenplay Scene: ${prompt}. Industry Courier formatting, dynamic INT./EXT. slugline, gripping present-tense action description, subtext-driven character dialogue, sound effect cues in ALL CAPS, and anamorphic lens direction`,
      modality: 'film',
      targetStudio: 'film_studio',
      detectedModality: 'film',
      confidenceScore: 0.94,
      chainOfThought: fallbackCoT,
      tags: ['HollywoodFormat', 'Sluglines', 'AnamorphicLens', 'DramaticSubtext'],
      suggestedSettings: { aspectRatio: '2.39:1', style: 'Cinematic_Epic' },
      explanation: 'Formatted into standard Hollywood screenplay scenes with camera and sound cues.',
    }),
    all: () => ({
      enhancedPrompt: `Unified Creative Vision: ${prompt}. 8K Photorealistic visual aesthetic, 60fps dynamic camera motion, 3D quad-topology asset ready, cinematic 124 BPM orchestral-electronic hybrid soundtrack, and Hollywood screenplay documentation`,
      modality: 'all',
      targetStudio: 'image_studio',
      detectedModality: 'all',
      confidenceScore: 0.97,
      chainOfThought: fallbackCoT,
      tags: ['OmniCreative', '8KMasterpiece', 'MultiModal'],
      suggestedSettings: { resolution: '8K', fps: 60, multiModalSync: true },
      explanation: 'Unified creative vision providing synchronized prompts across all media tools.',
    }),
  };

  const builder = fallbackBuilders[modality] || fallbackBuilders.image;
  return builder();
}

export async function generateFilmScript(params: {
  title: string;
  genre: string;
  logline: string;
  characters: string;
  tone: string;
  sceneCount?: number;
}): Promise<{ screenplay: string; synopsis: string; characterBreakdown: string[] }> {
  const client = getGeminiClient();
  const prompt = `You are a master Hollywood Screenwriter & Script Consultant.
Write an authentic, industry-standard professional screenplay scene in Hollywood standard format (Courier-style formatting, SLUGLINE in caps, ACTION in present tense, CHARACTER NAME centered/uppercase, PARENTHETICALS, and DIALOGUE).

Film Title: ${params.title}
Genre: ${params.genre}
Logline: ${params.logline}
Characters: ${params.characters}
Tone: ${params.tone}
Scenes requested: ${params.sceneCount || 2}

Output format:
Provide:
1. LOGLINE & DRAMATIC THEMES
2. CHARACTER PROFILES
3. FULL FORMATTED SCREENPLAY SCENES (with EXT./INT. sluglines, sound effects in CAPS, and compelling dialogue).`;

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-helium',
        contents: prompt,
      });
      const screenplay = response.text || '';
      return {
        screenplay,
        synopsis: params.logline,
        characterBreakdown: params.characters.split(',').map((c) => c.trim()),
      };
    } catch (e) {
      console.warn('Gemini script generation fallback:', e);
    }
  }

  // Fallback intelligent screenplay generator
  return {
    screenplay: `TITLE: ${params.title.toUpperCase()}
WRITTEN BY: iCALLOG AI Screenplay Engine
GENRE: ${params.genre}
TONE: ${params.tone}

=======================================================
LOGLINE:
${params.logline}
=======================================================

SCENE 1: EXT. NEO-METROPOLIS CITADEL - NIGHT [RAIN]

Drenching sheets of rain cascade across towering obsidian skyscrapers. Monolithic holographic advertisements flicker in cyan and magenta. 

A high-speed mag-lev train screeches past, casting strobing shadows over the lower industrial catwalks.

Emerging from the shadows is ARIA (30s), cybernetic trench coat soaked, an encrypted neural drive pulsing in her mechanical right hand.

ARIA
(whispering into comms)
Control, the perimeter is breached. The core cipher is live.

Static crackles through her earpiece. A deep synthetic voice cuts through the storm.

CYBER-CORE V18 (V.O.)
Proceed to sector 7. They already know you are inside the mainframe.

A sharp METALLIC CLICK echoes behind her. Two heavy tactical droids decloak from the mist, crimson optical visors locking onto her position.

ARIA
(smiles, unholstering plasma blade)
Then let us make sure they do not forget it.

ARIA DASHES forward as plasma fire illuminates the midnight sky--

CUT TO:

SCENE 2: INT. SUB-LEVEL VAULT - CONTINUOUS

Sparks rain down from ruptured conduit cables. The air is thick with ozone and ozone exhaust. 

Aria slides across the mirrored metallic floor, planting the drive into the central pedestal.

TERMINAL VOICE (A.I.)
Access Granted. Master protocol initialized.`,
    synopsis: params.logline,
    characterBreakdown: params.characters ? params.characters.split(',').map((c) => c.trim()) : ['Aria', 'Cyber-Core V18'],
  };
}

export async function generateFilmDirection(params: {
  script: string;
  directorStyle: string;
  aspectRatio: string;
  lightingStyle: string;
  colorPalette: string;
}): Promise<{
  shotList: Array<{
    shotNumber: number;
    shotType: string;
    cameraMovement: string;
    lens: string;
    description: string;
    audioCues: string;
    directorNotes: string;
  }>;
  visualMoodboard: string;
  lightingSetup: string;
  colorGradeLUT: string;
  soundDesignDirection: string;
}> {
  const client = getGeminiClient();
  const prompt = `You are an elite Hollywood Film Director and Cinematographer specializing in the style of ${params.directorStyle}.
Analyze the following script/scene and provide a comprehensive Director's Master Production Plan:

Aspect Ratio: ${params.aspectRatio}
Director Style: ${params.directorStyle}
Lighting Style: ${params.lightingStyle}
Color Palette: ${params.colorPalette}
Scene Text:
${params.script.slice(0, 1500)}

Please return a detailed JSON object with this exact structure:
{
  "visualMoodboard": "Detailed artistic vision and emotional beats",
  "lightingSetup": "Detailed lighting grid (Key light, Fill, Rim, Practical neons, Haze)",
  "colorGradeLUT": "Color grading recommendation (shadows, midtones, highlights, contrast curve)",
  "soundDesignDirection": "Sound design mix (Foley, sub-bass braams, synthetic atmospheres)",
  "shotList": [
    {
      "shotNumber": 1,
      "shotType": "Extreme Wide Shot (EWS) / Close Up (CU) / etc.",
      "cameraMovement": "Slow Dolly In / Steadicam Tracking / Whip Pan",
      "lens": "35mm Anamorphic T1.9 / 85mm Prime",
      "description": "Visual action in the frame",
      "audioCues": "Sound effects and score beat",
      "directorNotes": "Actor motivation, pacing, focal tension"
    }
  ]
}`;

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-helium',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });
      const parsed = JSON.parse(response.text || '{}');
      if (parsed.shotList && Array.isArray(parsed.shotList)) {
        return parsed;
      }
    } catch (e) {
      console.warn('Gemini film direction fallback:', e);
    }
  }

  // Fallback production plan
  return {
    visualMoodboard: `Cinematic visual atmosphere inspired by ${params.directorStyle}. High compositional symmetry with deep negative space, tactile atmospheric haze, and intense emotional focal tension. Frame framed in ${params.aspectRatio}.`,
    lightingSetup: `Three-point high-contrast lighting: 1200W HMI soft key at 45 degrees, negative fill on the shadow side for high-ratio falloff, and strong tungsten/neon rim light highlighting rain droplets and metallic edges. Atmosphere loaded with mineral haze.`,
    colorGradeLUT: `Teal and Amber Split-Tone LUT: Deep crushed blacks with cool cyan midtones in the shadows, glowing warm amber highlights for skin tones and visor glows, calibrated for HDR10 wide color gamut.`,
    soundDesignDirection: `Immersion through low-frequency sub-bass drones (30Hz-45Hz), isolated spatial rain Foley, tactile metallic armor clinks, and sudden silence before high-intensity action hits.`,
    shotList: [
      {
        shotNumber: 1,
        shotType: 'Extreme Wide Shot (EWS)',
        cameraMovement: 'Slow Crane Downward Tracking with Rain Foreground',
        lens: '28mm Master Anamorphic T1.9',
        description: 'Establish the towering cyber-spires of the citadel. Rain slicing across the lens flare.',
        audioCues: 'Deep orchestral sub-bass swell, thunder clap in surround left.',
        directorNotes: 'Allow the frame to breathe for 4 seconds before the protagonist enters the silhouette.',
      },
      {
        shotNumber: 2,
        shotType: 'Medium Tracking Shot (MS)',
        cameraMovement: 'Steadicam tracking backward as character advances',
        lens: '40mm Prime Lens, Shallow Depth of Field (f/1.8)',
        description: 'Aria strides down the catwalk, moisture dripping from her collar. Neural drive glows cyan.',
        audioCues: 'Tactile heavy footsteps splashing on metal grate, rapid breathing.',
        directorNotes: 'Keep the camera locked onto Aria eye-line. Tension must rise with each step.',
      },
      {
        shotNumber: 3,
        shotType: 'Tight Close-Up (CU)',
        cameraMovement: 'Snap Push-In on weapon unholstering',
        lens: '85mm Macro Prime (f/1.4)',
        description: 'Plasma blade ignites with sudden violet energy bloom reflecting in her iris.',
        audioCues: 'High-frequency plasma hum slicing through the rain hiss.',
        directorNotes: 'Hold on her resolute gaze for half a beat before cutting to action.',
      },
      {
        shotNumber: 4,
        shotType: 'Dutch Angle Over-The-Shoulder (OTS)',
        cameraMovement: 'Whip pan to hostile tactical droids locking weapons',
        lens: '35mm Wide Anamorphic',
        description: 'Two massive armored droids materialize from steam, twin targeting lasers crossing the frame.',
        audioCues: 'Hydraulic lock-on chirp, industrial synthetic riser.',
        directorNotes: 'Heighten spatial disorientation with a 15-degree canted angle.',
      },
    ],
  };
}

const GLOBAL_UNIVERSAL_POP_CULTURE_KNOWLEDGE: Record<string, { expansion: string; defaultStyle: string }> = {
  // --- 🧸 WORLD CARTOONS & ANIMATED TOONS ---
  'motu patlu': {
    expansion: 'Motu and Patlu iconic 3D animated comedy duo from Furfuri Nagar, Motu is a cheerful stout man with red tunic and mustache eating crispy hot samosas, Patlu is a slim smart bald man with round spectacles and yellow kurta, Furfuri Nagar background, vibrant 3D cartoon animation render',
    defaultStyle: '3D CGI Cartoon Animation (Pixar & DreamWorks style, vibrant colors)'
  },
  'motu': {
    expansion: 'Motu from Motu Patlu cartoon, cheerful plump man with mustache wearing red tunic enjoying crispy samosas, 3D animated comedy cartoon style',
    defaultStyle: '3D CGI Cartoon Animation'
  },
  'patlu': {
    expansion: 'Patlu from Motu Patlu cartoon, thin intelligent bald man with round spectacles in yellow kurta, 3D animated comedy cartoon style',
    defaultStyle: '3D CGI Cartoon Animation'
  },
  'chhota bheem': {
    expansion: 'Chhota Bheem from Dholakpur, brave muscular young Indian animated hero wearing orange dhoti eating golden laddoos, energetic heroic pose, colorful Indian cartoon animation style',
    defaultStyle: 'Indian 3D Cartoon Animation'
  },
  'chota bheem': {
    expansion: 'Chhota Bheem from Dholakpur, brave young hero in orange dhoti with laddoos, vibrant cartoon animation style',
    defaultStyle: 'Indian 3D Cartoon Animation'
  },
  'doraemon': {
    expansion: 'Doraemon robotic blue earless cat with red nose, bell collar and 4D magic pocket standing with Nobita Nobi in Tokyo neighborhood, cheerful bright anime cartoon style',
    defaultStyle: 'Classic 2D/3D Anime Cartoon'
  },
  'shinchan': {
    expansion: 'Shinchan Nohara, mischievous 5-year-old animated boy with thick eyebrows in iconic red t-shirt and yellow shorts with white puppy Shiro, funny cartoon anime style',
    defaultStyle: 'Anime Cartoon Animation'
  },
  'tom and jerry': {
    expansion: 'Tom the blue-grey cat and Jerry the clever little brown mouse in a dynamic humorous slapstick cartoon chase, vibrant classic animation style',
    defaultStyle: 'Classic 2D Slapstick Cartoon'
  },
  'mickey mouse': {
    expansion: 'Mickey Mouse iconic Disney cartoon character with round black ears, white gloves, red shorts with white buttons, and yellow shoes, classic cheerful animation style',
    defaultStyle: 'Classic Disney 2D/3D Cartoon'
  },
  'oggy': {
    expansion: 'Oggy the blue cat with red nose and white belly in funny cartoon battle against three cheeky cockroaches Joey Dee Dee and Marky, vibrant colorful slapstick cartoon style',
    defaultStyle: 'Slapstick Pop Cartoon'
  },
  'ben 10': {
    expansion: 'Ben 10 Tennyson hero activating the glowing green Omnitrix wristwatch with alien silhouettes in background, action-packed cartoon anime style',
    defaultStyle: 'Action Animated Series'
  },
  'spongebob': {
    expansion: 'SpongeBob SquarePants joyful yellow sponge in white shirt, red tie and brown square trousers standing in underwater Bikini Bottom with jellyfish, vibrant cartoon style',
    defaultStyle: 'Vibrant Undersea Cartoon'
  },
  'ninja hattori': {
    expansion: 'Ninja Hattori Kanzo in blue ninja kimono with yellow sash, jumping across Tokyo rooftops with brother Shinzo and dog Shishimaru, classic anime cartoon style',
    defaultStyle: 'Classic Anime Toon'
  },
  'little singham': {
    expansion: 'Little Singham the brave energetic kid super-cop in police uniform with sunglasses, roaring lion aura, Indian cartoon action style',
    defaultStyle: 'Indian 3D Cartoon Animation'
  },
  'shiva cartoon': {
    expansion: 'Shiva the brave young superhero boy riding his high-tech futuristic gadget super-cycle, action-packed 3D cartoon animation style',
    defaultStyle: '3D Action Cartoon Animation'
  },
  'roll no 21': {
    expansion: 'Kris the modern blue-skinned incarnation of Krishna in school uniform using magical peacock feather flute against demon principal Kanishk, Roll No 21 animation style',
    defaultStyle: 'Indian Pop Cartoon Animation'
  },
  'minions': {
    expansion: 'Minions cute yellow pill-shaped creatures with one or two round goggles in blue denim overalls, laughing and holding bananas, 3D CGI animation style',
    defaultStyle: 'Illumination 3D CGI Animation'
  },
  'kung fu panda': {
    expansion: 'Po the Giant Panda dragon warrior in martial arts kung fu pose with glowing chi energy, DreamWorks 3D animation style',
    defaultStyle: 'DreamWorks 3D CGI Masterpiece'
  },

  // --- 🦸 SUPERHEROES & COMIC ICONS ---
  'iron man': {
    expansion: 'Iron Man Tony Stark in glowing red and gold nanotech armor with blue arc reactor repulsor blast, high-tech holographic HUD, Marvel MCU blockbuster style',
    defaultStyle: 'Hollywood 8K Blockbuster Cinema'
  },
  'batman': {
    expansion: 'The Dark Knight Batman in stealth black armored batsuit standing atop Gotham City gargoyle skyscraper in heavy rain with Bat-Signal glowing in cloudy sky, DC cinema style',
    defaultStyle: 'Dark Neo-Noir IMAX Cinema'
  },
  'spider-man': {
    expansion: 'Spider-Man Peter Parker web-slinging between New York City skyscrapers at golden sunset, detailed fabric web-suit texture, dynamic aerial superhero pose, Marvel cinematic scale',
    defaultStyle: 'Photorealistic 8K Anamorphic IMAX'
  },
  'spiderman': {
    expansion: 'Spider-Man web-slinging between skyscrapers in dynamic acrobatic mid-air pose, iconic red and blue suit with raised web patterns, Marvel cinematic style',
    defaultStyle: 'Photorealistic 8K Anamorphic IMAX'
  },
  'superman': {
    expansion: 'Superman Clark Kent in classic blue suit with red cape billowing in the wind, glowing red heat vision eyes hovering above Metropolis skyline, DC cinematic lighting',
    defaultStyle: 'Epic Superhero Cinema'
  },
  'joker': {
    expansion: 'The Joker in vibrant purple tailored suit with green hair, chaotic smeared clown makeup and sinister chilling smile on foggy Gotham street, high-contrast psychological thriller style',
    defaultStyle: 'Dark Psychological Neo-Noir'
  },
  'thor': {
    expansion: 'Thor the God of Thunder with glowing blue lightning crackling from Mjolnir hammer and Stormbreaker axe, Norse warrior armor, storm clouds gathering, MCU epic scale',
    defaultStyle: 'Hollywood 8K Blockbuster Cinema'
  },
  'wolverine': {
    expansion: 'Wolverine Logan in classic yellow and blue suit with unsheathed adamantium claws glinting, ferocious battle expression, visceral action cinematic lighting',
    defaultStyle: 'Gritty Blockbuster Action'
  },
  'deadpool': {
    expansion: 'Deadpool Wade Wilson in red and black tactical suit with twin katanas on his back breaking the fourth wall with playful humorous pose, sparks and explosions background',
    defaultStyle: 'Action Comedy Blockbuster'
  },
  'shaktimaan': {
    expansion: 'Shaktimaan iconic Indian superhero in maroon costume with golden solar chakra on chest, levitating with spiral yogic cosmic energy vortex, heroic Indian superhero style',
    defaultStyle: 'Epic Mass Action Indian Cinema'
  },
  'krrish': {
    expansion: 'Krrish superhero in black long coat and black mask leaping across futuristic skyline with superhuman agility and lightning speed, high-octane Bollywood superhero style',
    defaultStyle: 'Bollywood & Mass Action Blockbuster'
  },

  // --- ⚔️ ANIME, MANGA & MANHWA HEROES ---
  'naruto': {
    expansion: 'Naruto Uzumaki ninja in orange jumpsuit with spiky blonde hair and blue headband forming glowing blue Rasengan chakra, dynamic anime action scene',
    defaultStyle: 'High-Octane Shonen Anime (Ufotable/MAPPA Quality)'
  },
  'goku': {
    expansion: 'Goku Super Saiyan with golden spiky hair, intense aura and glowing blue Kamehameha energy blast, Dragon Ball Z anime masterpiece',
    defaultStyle: 'Epic Shonen Anime Masterpiece'
  },
  'luffy': {
    expansion: 'Monkey D. Luffy Straw Hat captain with red vest and straw hat using Gear 5 Sun God Nika laughing joyfully, One Piece vibrant anime style',
    defaultStyle: 'Vibrant Shonen Anime'
  },
  'zoro': {
    expansion: 'Roronoa Zoro wielding Three-Sword Style Santoryu with glowing green Enma blade aura and bandana tied, fierce swordsman stance, One Piece MAPPA anime style',
    defaultStyle: 'High-Octane Shonen Anime'
  },
  'gojo': {
    expansion: 'Gojo Satoru Jujutsu sorcerer with white spiky hair, blindfold lifted revealing glowing infinite blue eyes activating Domain Expansion Unlimited Void, Jujutsu Kaisen MAPPA anime style',
    defaultStyle: 'Prestige MAPPA Anime Aesthetic'
  },
  'sukuna': {
    expansion: 'Ryomen Sukuna the King of Curses with tribal facial tattoos and sinister smile sitting on throne of skulls activating Malevolent Shrine domain, dark anime masterpiece',
    defaultStyle: 'Dark Fantasy Anime'
  },
  'sung jin-woo': {
    expansion: 'Sung Jin-Woo the Shadow Monarch with glowing purple eyes surrounded by shadowy soldier army, Solo Leveling dark manhwa action style',
    defaultStyle: 'Dark Fantasy Webtoon Manhwa'
  },
  'eren': {
    expansion: 'Eren Yeager Attack Titan with glowing green eyes and thunderous lightning strike, Attack on Titan cinematic anime style',
    defaultStyle: 'Cinematic Dark Anime'
  },
  'tanjiro': {
    expansion: 'Tanjiro Kamado with checkered haori wielding black Nichirin blade with fiery Hinokami Kagura solar dragon breathing, Demon Slayer Ufotable style',
    defaultStyle: 'Ufotable Visual Spectacle Anime'
  },
  'levi': {
    expansion: 'Captain Levi Ackerman spinning with dual blades and Omni-Directional Mobility gear cutting through giant titans, high-speed kinetic anime cinematography',
    defaultStyle: 'Prestige Cinematic Anime'
  },
  'saitama': {
    expansion: 'Saitama One Punch Man in yellow superhero suit and red cape with serious heroic punch shockwave shattering the background, dynamic anime action',
    defaultStyle: 'Epic Shonen Anime Masterpiece'
  },

  // --- 🔱 MYTHOLOGY, GODS & HISTORICAL LEGENDS ---
  'shiva': {
    expansion: 'Lord Shiva Mahadev in deep meditative bliss on the icy peak of Mount Kailash, glowing crescent moon in matted locks, sacred Ganga flowing, coiled serpent Vasuki around blue throat, holding golden Trishul with Damru, ashes smeared, divine radiant blue and golden aura, photorealistic 8K spiritual masterpiece',
    defaultStyle: 'Grand Indian Mythological Epic'
  },
  'krishna': {
    expansion: 'Lord Krishna standing in Vrindavan playing divine golden flute (Bansuri), wearing peacock feather crown and yellow silk pitambar, radiant dark-complexioned divine face, gentle cosmic smile, sacred cows and blooming lotuses, divine celestial golden glow',
    defaultStyle: 'Grand Indian Mythological Epic'
  },
  'ram': {
    expansion: 'Lord Rama Maryada Purushottam in warrior prince attire with golden bow Kodanda and arrow, serene dignified countenance, divine golden aura, Ayodhya palace backdrop, epic spiritual grandeur',
    defaultStyle: 'Grand Indian Mythological Epic'
  },
  'hanuman': {
    expansion: 'Lord Hanuman the mighty devotee of Rama, colossal muscular golden-hued form holding divine golden Gada mace, carrying the glowing Sanjeevani Dronagiri mountain, soaring across starry skies with radiant devotion',
    defaultStyle: 'Grand Indian Mythological Epic'
  },
  'shivaji maharaj': {
    expansion: 'Chhatrapati Shivaji Maharaj the legendary Maratha king in royal warrior attire with bejeweled turban, sharp mustache and regal sword seated on golden sinhasan throne in Raigad Fort, majestic historical grandeur',
    defaultStyle: 'Grand Indian Mythological Epic'
  },
  'zeus': {
    expansion: 'Zeus the King of Greek Gods on Mount Olympus with flowing white beard wielding crackling celestial lightning bolt, golden toga, majestic thunderous clouds',
    defaultStyle: 'Epic Dark Fantasy Artwork'
  },
  'odin': {
    expansion: 'Odin the Allfather of Asgard with single glowing eye, winged helmet, twin ravens Huginn and Muninn perched, holding spear Gungnir, Nordic cosmic grandeur',
    defaultStyle: 'Epic Dark Fantasy Artwork'
  },
  'cleopatra': {
    expansion: 'Cleopatra Queen of Egypt in regal golden jewel-encrusted gown and Nemes headdress standing by the Nile River and ancient Egyptian pyramid sunset, photorealistic 8K historical cinematic scale',
    defaultStyle: 'Photorealistic 8K Anamorphic IMAX'
  },

  // --- 🎬 CINEMA & OTT LEGENDS ---
  'sacred games': {
    expansion: 'Ganesh Gaitonde ruthless underworld crime lord in white kurta standing in smoky 1980s Mumbai underworld with Sartaj Singh cop in turban, Sacred Games gritty noir style',
    defaultStyle: 'Gritty Prestige OTT Crime Noir'
  },
  'mirzapur': {
    expansion: 'Kaleen Bhaiya Akhandanand Tripathi seated on royal wooden chair with Guddu Pandit wielding shotgun in dusty Mirzapur rustic crime world, dramatic high-contrast OTT cinema style',
    defaultStyle: 'Rustic Action Crime OTT Series'
  },
  'stranger things': {
    expansion: 'Eleven with hand outstretched using telekinetic power in neon 1980s Hawkins with terrifying towering Demogorgon and red storm in Upside Down world, Stranger Things Netflix style',
    defaultStyle: '80s Sci-Fi Retro Supernatural OTT'
  },
  'breaking bad': {
    expansion: 'Walter White Heisenberg in black pork pie hat and dark sunglasses standing in New Mexico desert beside yellow hazmat smoke with Jesse Pinkman, Breaking Bad cinematic AMC style',
    defaultStyle: 'Prestige Cinematic Drama'
  },
  'game of thrones': {
    expansion: 'Jon Snow in dark fur cloak holding Valyrian steel Longclaw sword with Daenerys Targaryen riding fire-breathing dragon over snow-covered Iron Throne, Game of Thrones HBO style',
    defaultStyle: 'Epic High Fantasy Cinema'
  },
  'money heist': {
    expansion: 'The Professor in tailored suit with glasses orchestrating heist alongside crew wearing red jumpsuits and Salvador Dali masks holding banknotes in bank vault, Money Heist Netflix style',
    defaultStyle: 'High-Stakes Thriller OTT Cinema'
  },
  'squid game': {
    expansion: 'Contestant 456 in green tracksuit standing on colorful playground with giant creepy robot doll and pink hooded guards with circle triangle square masks, Squid Game style',
    defaultStyle: 'Dystopian Korean Drama Thriller'
  },
  'the boys': {
    expansion: 'Homelander in American flag cape with glowing red laser eyes smiling menacingly in Vought tower with Billy Butcher in black trench coat holding crowbar, The Boys gritty superhero style',
    defaultStyle: 'Gritty Satirical Superhero OTT'
  },
  'peaky blinders': {
    expansion: 'Thomas Shelby in tailored tweed three-piece suit with flat cap smoking cigarette in moody misty 1920s Birmingham alleyway, Peaky Blinders BBC cinematic style',
    defaultStyle: 'Moody British Period Crime Noir'
  },
  'panchayat': {
    expansion: 'Abhishek Tripathi Sachiv Ji sitting on plastic chair outside Phulera Panchayat office with Pradhan Ji Vikas and Prahlad eating samosas in rural village, Panchayat heartwarming style',
    defaultStyle: 'Warm Rural Indian Cinema'
  },
  'rrr': {
    expansion: 'Ram Charan as Alluri Sitarama Raju with fiery bow and arrow beside Jr NTR as Komaram Bheem leaping with roaring tiger, epic Indian blockbuster RRR cinema style',
    defaultStyle: 'Epic Mass Action Indian Cinema'
  },
  'kgf': {
    expansion: 'Rocky Bhai Yash in tailored suit smoking cigar holding heavy Browning machine gun with sparks and fire in gold mines, KGF cinematic high-contrast gold-tinted action style',
    defaultStyle: 'High-Contrast Stylized Action Cinema'
  },
  'bahubali': {
    expansion: 'Amarendra Baahubali lifting heavy stone Shivling with waterfalls of Mahishmati kingdom in background, epic Indian fantasy cinema style',
    defaultStyle: 'Grand Indian Mythological Epic'
  },
  'pushpa': {
    expansion: 'Pushpa Raj Allu Arjun with folded beard and rugged red sandalwood forest attire, iconic Jhukega Nahi pose with axe, intense mass cinema style',
    defaultStyle: 'Rugged Mass Action Cinema'
  },
  'harry potter': {
    expansion: 'Harry Potter with round glasses and lightning bolt scar holding glowing wand casting Expecto Patronum silver stag patronus in front of Hogwarts Castle at night, Harry Potter magical cinema style',
    defaultStyle: 'Enchanted Magical Fantasy Cinema'
  },
  'star wars': {
    expansion: 'Darth Vader dark Sith Lord in black helmet with glowing crimson red lightsaber in foggy Imperial Star Destroyer corridor, Star Wars iconic cinematic style',
    defaultStyle: 'Epic Space Opera Sci-Fi'
  },
  'avatar': {
    expansion: 'Na\'vi warrior Neytiri with blue bioluminescent striped skin and glowing yellow eyes riding Banshee ikran over floating Hallelujah Mountains on Pandora, Avatar 8K IMAX style',
    defaultStyle: 'Photorealistic 8K Anamorphic IMAX'
  },
  'john wick': {
    expansion: 'John Wick Keanu Reeves in tailored black tactical suit holding custom pistol in rain-soaked neon Continental Hotel courtyard, stylish neo-noir action cinema',
    defaultStyle: 'Neo-Noir Shadow Detective & Femme Fatale'
  },
  'jack sparrow': {
    expansion: 'Captain Jack Sparrow in pirate coat, dreadlocks with beads and tricorn hat steering ship wheel of the Black Pearl in stormy tropical Caribbean sea, swashbuckling cinema style',
    defaultStyle: 'Hollywood 8K Blockbuster Cinema'
  },

  // --- 🎮 VIDEO GAMES LEGENDS ---
  'gta': {
    expansion: 'Grand Theft Auto GTA 6 neon-lit Vice City ocean drive with luxury sports cars, palm trees, golden sunset, and dynamic action protagonists, Rockstar Games AAA graphics',
    defaultStyle: 'Unreal Engine 5 Octane 3D Gaming'
  },
  'witcher': {
    expansion: 'Geralt of Rivia white-haired monster slayer with twin silver and steel swords on his back, glowing yellow Cat eyes, casting Quen sign in dark Velen forest, Witcher 3 AAA RPG style',
    defaultStyle: 'Dark Fantasy Next-Gen Game Render'
  },
  'cyberpunk 2077': {
    expansion: 'V cyberpunk mercenary with cybernetic glowing eye implants and mantis blades standing in rain-slicked neon Night City with flying aerodynes, Cyberpunk 2077 ray-traced style',
    defaultStyle: 'Cyberpunk Neon Synthwave'
  },
  'god of war': {
    expansion: 'Kratos the Spartan Ghost of Sparta with glowing red war tattoo holding frozen Leviathan Axe with son Atreus in snowy Norse realm of Midgard, God of War AAA cinematic style',
    defaultStyle: 'AAA Cinematic Next-Gen Render'
  },
  'red dead': {
    expansion: 'Arthur Morgan rugged outlaw cowboy on horseback aiming revolver during blazing crimson sunset over western frontier valley, Red Dead Redemption 2 photorealistic style',
    defaultStyle: 'Photorealistic Western Cinema'
  },
  'elden ring': {
    expansion: 'Tarnished warrior in knight armor looking up at colossal glowing golden Erdtree spanning the sky of Lands Between, Elden Ring dark fantasy masterpiece',
    defaultStyle: 'Epic Dark Fantasy Artwork'
  },
  'bgmi': {
    expansion: 'PUBG BGMI battle royale squad in level 3 helmets and ghillie suits rushing red flare gun smoke airdrop crate in Erangel with buggy, AAA shooter graphics',
    defaultStyle: 'AAA Action Tactical Shooter'
  },
  'minecraft': {
    expansion: 'Steve with diamond armor and glowing enchanted sword standing near cozy wooden cabin with cubic landscape and glowing redstone lamps, ultra-realistic Minecraft shader style',
    defaultStyle: 'Next-Gen 3D Voxel Shader Art'
  },
  'free fire': {
    expansion: 'DJ Alok character with glowing music soundwave aura and dual pistols in Bermuda battle arena, Free Fire action style',
    defaultStyle: 'Stylized Action Mobile AAA'
  },
  'valorant': {
    expansion: 'Jett Korean duelist agent floating mid-air throwing glowing wind kunai knives in neon futuristic cyber city site, Valorant stylized tactical shooter style',
    defaultStyle: 'Stylized Cel-Shaded Hero Shooter'
  },

  // --- 👑 REAL CELEBRITIES & VIP ICONS ---
  'virat kohli': {
    expansion: 'Virat Kohli Indian cricket legend in official blue jersey with MRF cricket bat, passionate roaring celebration in floodlit stadium packed with cheering crowd, photorealistic 8K sports photography',
    defaultStyle: 'Photorealistic 8K Anamorphic IMAX'
  },
  'ronaldo': {
    expansion: 'Cristiano Ronaldo football legend celebrating with iconic SIUU jump in packed stadium under bright arena floodlights, hyper-detailed athletic muscle definition, photorealistic 8K',
    defaultStyle: 'Photorealistic 8K Anamorphic IMAX'
  },
  'messi': {
    expansion: 'Lionel Messi in football jersey lifting golden trophy with both hands pointing to the sky under golden stadium confetti, iconic football legend moment, photorealistic 8K',
    defaultStyle: 'Photorealistic 8K Anamorphic IMAX'
  },
  'shah rukh khan': {
    expansion: 'Shah Rukh Khan King of Bollywood in iconic open arms romantic hero pose on picturesque scenic ridge, tailored black jacket, charismatic smile, golden hour cinema lighting',
    defaultStyle: 'Bollywood & Mass Action Blockbuster'
  },
  'elon musk': {
    expansion: 'Elon Musk standing in futuristic Starship rocket launchpad at sunset with glowing SpaceX rockets and Tesla Cybertruck, futuristic tech visionary photography',
    defaultStyle: 'Photorealistic 8K Anamorphic IMAX'
  },
};

export async function generateAiImage(params: {
  prompt: string;
  style?: string;
  resolution?: string;
  aspectRatio?: string;
}): Promise<{ imageUrl: string; prompt: string; source: string }> {
  let { prompt, style = 'Photorealistic 8K Anamorphic IMAX', resolution = '8K', aspectRatio = '16:9' } = params;
  const client = getGeminiClient();

  // 0. Intelligent Universal Pop-Culture, Character & Franchise Knowledge Expander
  const cleanPromptLower = prompt.toLowerCase();
  let matchedPopCulture = false;
  let expandedCharacterPrompt = prompt;
  let effectiveStyle = style;

  for (const [key, config] of Object.entries(GLOBAL_UNIVERSAL_POP_CULTURE_KNOWLEDGE)) {
    const regex = new RegExp(`\\b${key}\\b`, 'i');
    if (regex.test(cleanPromptLower)) {
      matchedPopCulture = true;
      expandedCharacterPrompt = `${config.expansion}, ${prompt}`;
      if (!style || style === 'Cyberpunk' || style === 'Photorealistic 8K Anamorphic IMAX') {
        effectiveStyle = config.defaultStyle;
      }
      break;
    }
  }

  // Detect general archetypes / franchises if not matched in specific dictionary
  if (!matchedPopCulture) {
    if (cleanPromptLower.includes('cartoon') || cleanPromptLower.includes('toon') || cleanPromptLower.includes('disney') || cleanPromptLower.includes('pixar')) {
      effectiveStyle = '3D CGI Cartoon Animation (Pixar & DreamWorks style, vibrant colors)';
    } else if (cleanPromptLower.includes('anime') || cleanPromptLower.includes('manga') || cleanPromptLower.includes('manhwa')) {
      effectiveStyle = 'High-Octane Japanese Anime Masterpiece';
    } else if (cleanPromptLower.includes('game') || cleanPromptLower.includes('gaming')) {
      effectiveStyle = 'Unreal Engine 5 Octane 3D Gaming';
    } else if (cleanPromptLower.includes('hero') || cleanPromptLower.includes('marvel') || cleanPromptLower.includes('dc')) {
      effectiveStyle = 'Hollywood 8K Blockbuster Cinema';
    } else if (cleanPromptLower.includes('god') || cleanPromptLower.includes('myth') || cleanPromptLower.includes('shiva') || cleanPromptLower.includes('temple')) {
      effectiveStyle = 'Grand Indian Mythological Epic';
    } else if (cleanPromptLower.includes('18+') || cleanPromptLower.includes('mature') || cleanPromptLower.includes('erotic') || cleanPromptLower.includes('noir')) {
      effectiveStyle = 'Dark Erotic Thriller & Neo-Noir (Uncensored)';
    }
  }

  // Resolution-calibrated razor-sharp anti-blur prompt calibration
  const is8k = resolution === '8K';
  const is4k = resolution === '4K' || resolution === '2K';
  const fidelityTag = is8k
    ? 'native 8K UHD IMAX masterpiece, razor-sharp focus, crystal clear micro-textures, zero blur, cinematic volumetric lighting, uncompressed raw fidelity'
    : is4k
    ? '4K UHD ultra-sharp masterpiece, crystal clarity, precise focus, zero blur, dynamic range'
    : 'high-resolution crisp artwork, sharp focus, vibrant contrast';

  const styledPrompt = `${expandedCharacterPrompt}, ${effectiveStyle} style, ${fidelityTag}`;

  // 1. Try Gemini Image model if available
  if (client) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [{ text: styledPrompt }],
        },
      });

      const candidate = response.candidates?.[0];
      const imagePart = candidate?.content?.parts?.find((p) => p.inlineData?.data);
      if (imagePart && imagePart.inlineData?.data) {
        const mimeType = imagePart.inlineData.mimeType || 'image/png';
        const dataUrl = `data:${mimeType};base64,${imagePart.inlineData.data}`;
        return {
          imageUrl: dataUrl,
          prompt,
          source: 'gemini-3.1-flash-lite-image',
        };
      }
    } catch {
      // Gemini 3.1 Image model requires specific billing tier; smoothly proceed to Neural Flux engine
    }
  }

  // 2. High-Fidelity Prompt-Accurate Neural Flux Diffusion Engine
  // Scale resolution dynamically: use crisp 1920x1080 / 1440p / high-res to avoid blur
  let width = 1280;
  let height = 1280;
  if (aspectRatio === '16:9') {
    width = is8k || is4k ? 1920 : 1280;
    height = is8k || is4k ? 1080 : 720;
  } else if (aspectRatio === '9:16') {
    width = is8k || is4k ? 1080 : 720;
    height = is8k || is4k ? 1920 : 1280;
  } else if (aspectRatio === '4:3') {
    width = is8k || is4k ? 1440 : 1024;
    height = is8k || is4k ? 1080 : 768;
  } else if (aspectRatio === '21:9') {
    width = is8k || is4k ? 1920 : 1344;
    height = is8k || is4k ? 820 : 576;
  } else if (aspectRatio === '1:1') {
    width = is8k || is4k ? 1440 : 1024;
    height = is8k || is4k ? 1440 : 1024;
  }

  const randomSeed = Math.floor(Math.random() * 9999999);
  const cleanPrompt = encodeURIComponent(styledPrompt.slice(0, 420));
  const neuralUrl = `https://image.pollinations.ai/prompt/${cleanPrompt}?width=${width}&height=${height}&seed=${randomSeed}&nologo=true&model=flux`;

  // Fetch server-side so intermittent 503 responses never leak as red console errors in the browser
  if (Date.now() >= pollinationsCooldownUntil) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const imgResp = await fetch(neuralUrl, {
        signal: controller.signal,
        headers: { Accept: 'image/*' },
      });
      const contentType = imgResp.headers.get('content-type') || '';
      if (imgResp.ok && contentType.startsWith('image/')) {
        const arrBuf = await imgResp.arrayBuffer();
        if (arrBuf.byteLength > 256) {
          const base64 = Buffer.from(arrBuf).toString('base64');
          return {
            imageUrl: `data:${contentType.split(';')[0]};base64,${base64}`,
            prompt,
            source: 'flux-neural-diffusion',
          };
        }
      } else if (imgResp.status === 503 || imgResp.status === 429 || imgResp.status >= 500) {
        pollinationsCooldownUntil = Date.now() + 2 * 60 * 1000;
        console.warn(`Pollinations image endpoint returned ${imgResp.status}; pausing external fetches for 2m.`);
      }
    } catch (err) {
      pollinationsCooldownUntil = Date.now() + 60 * 1000;
      console.warn(`Pollinations image fetch fallback: ${getShortErrorReason(err)}`);
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    imageUrl: buildLocalStudioPosterSvg(prompt, effectiveStyle, width, height),
    prompt,
    source: 'local-fallback',
  };
}

let pollinationsCooldownUntil = 0;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildLocalStudioPosterSvg(prompt: string, style: string, width: number, height: number): string {
  const safeW = Math.min(1280, Math.max(512, width));
  const safeH = Math.min(1280, Math.max(512, height));
  const cleanTitle = escapeXml((prompt || 'ICALL-OG Studio Creation').slice(0, 72));
  const cleanStyle = escapeXml((style || 'Studio Visual').slice(0, 40));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${safeW}" height="${safeH}" viewBox="0 0 ${safeW} ${safeH}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="50%" stop-color="#1e1b4b"/>
      <stop offset="100%" stop-color="#083344"/>
    </linearGradient>
    <radialGradient id="glow1" cx="25%" cy="25%" r="55%">
      <stop offset="0%" stop-color="#6366f1" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#6366f1" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="80%" cy="75%" r="50%">
      <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#06b6d4" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${safeW}" height="${safeH}" fill="url(#bg)"/>
  <rect width="${safeW}" height="${safeH}" fill="url(#glow1)"/>
  <rect width="${safeW}" height="${safeH}" fill="url(#glow2)"/>
  <rect x="44" y="44" width="${safeW - 88}" height="${safeH - 88}" rx="28" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="2"/>
  <text x="80" y="${Math.round(safeH * 0.44)}" fill="#22d3ee" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" letter-spacing="2">ICALL-OG • ${cleanStyle.toUpperCase()}</text>
  <text x="80" y="${Math.round(safeH * 0.54)}" fill="#f8fafc" font-family="system-ui, -apple-system, sans-serif" font-size="38" font-weight="800">${cleanTitle}</text>
  <text x="80" y="${Math.round(safeH * 0.62)}" fill="#cbd5e1" font-family="system-ui, -apple-system, sans-serif" font-size="20">Local Studio Preview (External image engine busy — click Regenerate anytime)</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export async function generateAiDocument(params: {
  topic: string;
  format?: string;
  language?: string;
}): Promise<{
  title: string;
  content: string;
  sections: string[];
  summary: string;
}> {
  const { topic, format = 'Executive Report', language = 'English/Hindi' } = params;
  const client = getGeminiClient();

  const prompt = `You are an elite Executive Document Architect & Business Strategist for iCALLOG Office Suite.
Write a comprehensive, publication-grade professional document on the topic: "${topic}".
Target Format: ${format}.
Language requirement: If user query was in Hindi or Hinglish, provide a professional bilingual or clearly phrased Hindi/English output, otherwise polished executive English.

Structure requirement:
1. DOCUMENT TITLE (# Header)
2. EXECUTIVE SUMMARY (## Header & 2-3 concise paragraphs)
3. STRATEGIC CONTEXT & PROBLEM STATEMENT (## Header & bullet points)
4. CORE ARCHITECTURE / METHODOLOGY / ACTION PLAN (## Header & detailed sections)
5. FINANCIAL, RESOURCE & ROI BREAKDOWN (## Header & formatted table/breakdown)
6. TIMELINE & MILESTONES (## Header & numbered phases)
7. RISK MITIGATION & COMPLIANCE (## Header)
8. CONCLUSION & NEXT STEPS (## Header)

Format with clean Markdown. Be thorough, detailed, and directly applicable.`;

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-helium',
        contents: prompt,
      });
      const content = response.text || '';
      const titleMatch = content.match(/^#\s+(.+)$/m);
      const title = titleMatch ? titleMatch[1].trim() : `${topic.slice(0, 50)} - Executive Proposal`;
      const sections = Array.from(content.matchAll(/^##\s+(.+)$/gm)).map((m) => m[1].trim());

      return {
        title,
        content,
        sections: sections.length > 0 ? sections : ['Executive Summary', 'Core Strategy', 'Action Plan', 'Conclusion'],
        summary: `Complete ${format} generated with structured sections and executive analysis.`,
      };
    } catch (err) {
      console.warn('Gemini document generation fallback:', err);
    }
  }

  // Fallback high quality document template
  const fallbackTitle = `EXECUTIVE STRATEGY REPORT: ${topic.toUpperCase().slice(0, 60)}`;
  const fallbackContent = `# ${fallbackTitle}

## 1. EXECUTIVE SUMMARY
This document outlines the strategic roadmap, architectural framework, and implementation pipeline for **${topic}**. Designed for iCALLOG Executive Suite, this blueprint addresses market viability, technological integration, resource allocation, and anticipated ROI.

## 2. PROBLEM STATEMENT & MARKET OPPORTUNITY
- **Market Dynamics:** Rapid shifts require automated AI workflows and real-time execution.
- **Identified Gap:** Traditional production pipelines suffer from latency and high fragmentation across media tools.
- **Strategic Advantage:** Unifying generative synthesis with scalable micro-service orchestration delivers 10x throughput.

## 3. CORE ARCHITECTURAL SPECIFICATION
1. **Intelligent Ingestion:** Natural language processing across multilingual inputs (Hindi, Hinglish, English).
2. **Dynamic Modality Dispatch:** Direct routing to 8K Image, 60fps Video, 3D WebGL, and Audio engines.
3. **PBR Real-Time Calibrations:** Vertex shader bone transformations and low-latency audio synthesis.

## 4. FINANCIAL PROJECTIONS & RESOURCE ALLOCATION
| Phase | Milestone Objective | Estimated Budget | Projected Timeline |
|---|---|---|---|
| Phase 1 | Foundation & Core Engine Setup | ₹15,00,000 | Weeks 1–4 |
| Phase 2 | Generative AI Integration & Rigging | ₹28,00,000 | Weeks 5–10 |
| Phase 3 | Multi-Modal Scaling & Deployment | ₹22,00,000 | Weeks 11–16 |

## 5. RISK MANAGEMENT & COMPLIANCE
- **Data Privacy:** Strict zero-retention on sensitive enterprise records.
- **Model Governance:** Real-time quota management with automatic fallback balancing.
- **SLA Commitment:** 99.9% uptime across distributed inference nodes.

## 6. CONCLUSION & IMMEDIATE NEXT STEPS
Immediate execution is recommended to capitalize on the first-mover advantage within this vertical. Stakeholders are advised to approve Phase 1 allocation upon review of this memorandum.`;

  return {
    title: fallbackTitle,
    content: fallbackContent,
    sections: ['Executive Summary', 'Problem Statement', 'Core Architecture', 'Financial Projections', 'Risk Management', 'Conclusion'],
    summary: 'Executive strategy report generated with standard corporate formatting.',
  };
}

export async function generateAiSongLyrics(params: {
  topic: string;
  genre?: string;
  language?: string;
  tempoBpm?: number;
}): Promise<{
  title: string;
  lyrics: string;
  genre: string;
  tempoBpm: number;
  musicalKey: string;
  arrangementNotes: string;
}> {
  const { topic, genre = 'Bollywood / High-Beat Pop', language = 'Hindi / Hinglish', tempoBpm = 124 } = params;
  const client = getGeminiClient();

  const prompt = `You are a master Music Director, Lyricist & Studio Producer for iCALLOG Music Studio.
Compose a complete, radio-ready song based on this topic/idea: "${topic}".
Musical Genre: ${genre}
Language: ${language} (If Hindi/Hinglish requested, write authentic poetic and catchy lyrics with Latin Roman script / Devanagari mix)
Tempo: ${tempoBpm} BPM

Format output strictly as:
TITLE: [Song Title]
MUSICAL KEY: [e.g. C Minor / A Minor]
TEMPO: ${tempoBpm} BPM
ARRANGEMENT NOTES: [Instrumentation, sub-bass, drum beat, vibe]

[Verse 1]
[Lyrics]

[Pre-Chorus]
[Lyrics]

[Chorus] (The catchy high-energy hook)
[Lyrics]

[Verse 2]
[Lyrics]

[Bridge]
[Lyrics]

[Chorus]
[Lyrics]

[Outro]
[Lyrics]`;

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-helium',
        contents: prompt,
      });
      const lyricsText = response.text || '';
      const titleMatch = lyricsText.match(/^TITLE:\s*(.+)$/im);
      const title = titleMatch ? titleMatch[1].trim() : `${topic.slice(0, 40)} - Studio Mix`;
      const keyMatch = lyricsText.match(/MUSICAL KEY:\s*(.+)$/im);
      const musicalKey = keyMatch ? keyMatch[1].trim() : 'C Minor';
      const notesMatch = lyricsText.match(/ARRANGEMENT NOTES:\s*([^\n]+)/im);
      const arrangementNotes = notesMatch ? notesMatch[1].trim() : 'Analog Moog bass, 808 kick, layered synths, wide stereo chorus';

      return {
        title,
        lyrics: lyricsText,
        genre,
        tempoBpm,
        musicalKey,
        arrangementNotes,
      };
    } catch (err) {
      console.warn('Gemini song lyrics generation fallback:', err);
    }
  }

  // Fallback poetic song arrangement
  const fallbackLyrics = `TITLE: ${topic.slice(0, 30).toUpperCase()} (Studio Mix)
MUSICAL KEY: D Minor
TEMPO: ${tempoBpm} BPM
ARRANGEMENT NOTES: Punchy 808 sub-bass, modern dholak syncopation, ambient pads, crisp vocal autotune

[Verse 1]
Dheere dheere chal rahi hai ye hawayein
Dil ke kone se uthi hain ye duayein
Raat ke andhere mein chamak raha hai noor
Tere bina har ek lamha lag raha fitoor

[Pre-Chorus]
Dharkanon ki taan pe ye saans tham gayi
Teri meri dastaan zameen pe jam gayi
Ab rukna nahi, ab jhukna nahi
Sangeet ki lehar mein behna hai

[Chorus]
Aao milke jhoomein is sangeet ke saath
Haathon mein tham ke ek doosre ka haath
Yehi hai zindagani, yehi hai fasana
Dil ki har dharkan ko bas khushi se gaana!

[Verse 2]
Sitaron ki roshni mein khoya hai jahaan
Dhoond raha tha dil apna aashiyan
Aaj mili manzil, aaj mila sahil
Surili dhunon se ho gaya sab kabil

[Bridge]
Bass drop hoga ab, ground shakers chalenge
Har ek kone mein neon lights jalenge
Hold the rhythm tight, feel the groove tonight!

[Chorus]
Aao milke jhoomein is sangeet ke saath
Haathon mein tham ke ek doosre ka haath
Yehi hai zindagani, yehi hai fasana
Dil ki har dharkan ko bas khushi se gaana!

[Outro]
Fading echo on the beat...
Dil ki har dharkan... khushi se gaana...`;

  return {
    title: `${topic.slice(0, 30)} (Studio Master)`,
    lyrics: fallbackLyrics,
    genre,
    tempoBpm,
    musicalKey: 'D Minor',
    arrangementNotes: 'Punchy 808 sub-bass, modern dholak syncopation, ambient pads, crisp vocal autotune',
  };
}

export interface MasterAiOrchestrationResult {
  success: boolean;
  originalPrompt: string;
  detectedSubject?: string;
  detectedUniverse?: string;
  aiMode: string;
  recommendedStudio: string;
  masterEnhancedPrompt: string;
  cinematicDirectives: {
    cameraMotion: string;
    lighting: string;
    aspectRatio: string;
    fps: number;
    colorGrade: string;
    vfxElements: string;
  };
  storyAndDialogue: {
    sceneTitle: string;
    logline: string;
    characterBeats: string[];
    dialogueSnippet: string;
  };
  musicAndAudio: {
    genre: string;
    bpm: number;
    musicalKey: string;
    soundFx: string[];
    voiceStyle: string;
  };
  threeDimParams: {
    meshTopology: string;
    boneCount: number;
    shaderStyle: string;
    materialPbr: string;
  };
  documentPlan: {
    summary: string;
    actionItems: string[];
  };
  activeAiConsensus: Array<{
    engineName: string;
    role: string;
    status: 'active' | 'ready';
    latencyMs: number;
  }>;
  suggestedExecutions: Array<{
    label: string;
    targetStudio: string;
    actionType: 'render_image' | 'render_video' | 'generate_script' | 'synthesize_audio' | 'build_3d' | 'create_doc';
    payload: any;
  }>;
}

export async function orchestrateMasterAiRequest(params: {
  prompt: string;
  aiMode?: string;
  language?: string;
  creativityLevel?: number;
  targetStudio?: string;
  autoExecute?: boolean;
}): Promise<MasterAiOrchestrationResult> {
  const { prompt, aiMode = 'omni_fusion', language = 'auto', creativityLevel = 0.8 } = params;
  const client = getGeminiClient();

  // Find character or universe match
  const promptLower = prompt.toLowerCase();
  let detectedSubject = 'Universal Concept';
  let detectedUniverse = 'Original / Cinematic';
  let characterKnowledgeContext = '';

  for (const [key, val] of Object.entries(GLOBAL_UNIVERSAL_POP_CULTURE_KNOWLEDGE)) {
    if (promptLower.includes(key)) {
      detectedSubject = key.toUpperCase();
      detectedUniverse = val.defaultStyle;
      characterKnowledgeContext = `Character Lore & Accurate Visual Anchor: ${val.expansion}`;
      break;
    }
  }

  const systemInstructions = `You are the Omni-AI Master Brain for iCALLOG Studio — a unified super-AI that merges Gemini 2.5 Flash, Gemini Pro, Neural Flux, Audio Synthesis, and 3D Engine.
The user enters any creative prompt (in Hindi, Hinglish, English, or any global language).
Your job is to act as the Master AI Orchestrator that creates a complete multi-modal synthesis for the user's idea.

User Input: "${prompt}"
AI Mode: ${aiMode}
Language Tone: ${language}
Creativity Index: ${creativityLevel}
${characterKnowledgeContext ? `Known Lore Anchor: ${characterKnowledgeContext}` : ''}

Respond STRICTLY with valid, parseable JSON matching this schema:
{
  "detectedSubject": "${detectedSubject}",
  "detectedUniverse": "${detectedUniverse}",
  "recommendedStudio": "image_studio" | "video_audio" | "film_studio" | "song_studio" | "holo_sculpt_3d" | "office_suite" | "game_studio",
  "masterEnhancedPrompt": "Ultra-rich, photorealistic 8K master visual prompt with subject details, lens (35mm f/1.4), volumetric cinematic lighting, textures, hyper-detail, and negative avoidance",
  "cinematicDirectives": {
    "cameraMotion": "e.g. Dynamic 360 Orbit / Smooth FPV Drone Dolly / Slow Anamorphic Zoom",
    "lighting": "e.g. Volumetric Golden Hour rim lighting with soft atmospheric haze",
    "aspectRatio": "16:9" | "9:16" | "1:1" | "21:9",
    "fps": 60,
    "colorGrade": "e.g. Hollywood Blockbuster Arri Alexa Teal & Orange LUT",
    "vfxElements": "e.g. Hyper-realistic particle sparks, dynamic smoke simulation, refraction"
  },
  "storyAndDialogue": {
    "sceneTitle": "Short punchy scene title",
    "logline": "1-sentence gripping logline",
    "characterBeats": ["Action beat 1", "Action beat 2", "Climax beat"],
    "dialogueSnippet": "Catchy bilingual or English/Hindi punchy dialogue line suitable for the scene"
  },
  "musicAndAudio": {
    "genre": "e.g. Epic Cinematic Hybrid Orchestral / Cyberpunk Synthwave / Bollywood Pop",
    "bpm": 128,
    "musicalKey": "D Minor",
    "soundFx": ["Sub-bass boom", "Whoosh transition", "Atmospheric vinyl drone"],
    "voiceStyle": "e.g. Deep Hollywood Narrator / Energetic Youthful / Divine Echoing"
  },
  "threeDimParams": {
    "meshTopology": "Quad-Dominant Game Ready (25,000 Polys)",
    "boneCount": 54,
    "shaderStyle": "Unreal Engine 5 Lumen Subsurface PBR",
    "materialPbr": "Roughness 0.3, Metallic 0.8, Normal Map 4K Micro-Textures"
  },
  "documentPlan": {
    "summary": "High-level strategic vision summary",
    "actionItems": ["Phase 1 Asset Generation", "Phase 2 Cinematic Assembly", "Phase 3 Final Master Export"]
  }
}`;

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-helium',
        contents: systemInstructions,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const rawJson = response.text || '{}';
      const parsed = JSON.parse(rawJson);

      const activeAiConsensus: MasterAiOrchestrationResult['activeAiConsensus'] = [
        { engineName: 'Gemini 3.8 Flash Core', role: 'Context & Multi-Modal Orchestration', status: 'active', latencyMs: 82 },
        { engineName: 'Flux 1.1 Neural Diffusion', role: 'Photoreal 8K Visual Synthesis', status: 'ready', latencyMs: 140 },
        { engineName: 'Pollinations Zero-Stall Fallback', role: 'High-Availability Instant Render', status: 'ready', latencyMs: 45 },
        { engineName: 'Audio Neural Synth & TTS', role: 'Voice Cloning & Music Harmonics', status: 'ready', latencyMs: 110 },
        { engineName: 'Cinematic 60fps Director AI', role: 'Camera Trajectory & Spatial Lighting', status: 'ready', latencyMs: 65 },
        { engineName: 'Universal Character Knowledge Matrix', role: 'Lore & Costume Consistency', status: 'active', latencyMs: 12 },
      ];

      const suggestedExecutions: MasterAiOrchestrationResult['suggestedExecutions'] = [
        {
          label: '🖼️ Render Master 8K Visual',
          targetStudio: 'image_studio',
          actionType: 'render_image',
          payload: {
            prompt: parsed.masterEnhancedPrompt || prompt,
            style: parsed.detectedUniverse || 'Cinematic 8K',
            aspectRatio: parsed.cinematicDirectives?.aspectRatio || '16:9',
            resolution: '8K',
          },
        },
        {
          label: '🎬 Generate 60fps Cinema Video',
          targetStudio: 'video_audio',
          actionType: 'render_video',
          payload: {
            prompt: parsed.masterEnhancedPrompt || prompt,
            cinematicStyle: parsed.cinematicDirectives?.cameraMotion || '360° Cinematic Dolly',
            resolution: '8K',
            fps: parsed.cinematicDirectives?.fps || 60,
          },
        },
        {
          label: '📜 Create Storyboard & Script',
          targetStudio: 'film_studio',
          actionType: 'generate_script',
          payload: {
            title: parsed.storyAndDialogue?.sceneTitle || prompt,
            logline: parsed.storyAndDialogue?.logline || '',
            dialogue: parsed.storyAndDialogue?.dialogueSnippet || '',
          },
        },
        {
          label: '🎵 Compose Music & Voice Track',
          targetStudio: 'song_studio',
          actionType: 'synthesize_audio',
          payload: {
            genre: parsed.musicAndAudio?.genre || 'Cinematic',
            bpm: parsed.musicAndAudio?.bpm || 128,
            key: parsed.musicAndAudio?.musicalKey || 'C Minor',
          },
        },
        {
          label: '🕹️ Build 3D Mesh & Rigging',
          targetStudio: 'holo_sculpt_3d',
          actionType: 'build_3d',
          payload: {
            topology: parsed.threeDimParams?.meshTopology || 'Game Ready',
            shader: parsed.threeDimParams?.shaderStyle || 'Unreal PBR',
          },
        },
      ];

      return {
        success: true,
        originalPrompt: prompt,
        detectedSubject: parsed.detectedSubject || detectedSubject,
        detectedUniverse: parsed.detectedUniverse || detectedUniverse,
        aiMode,
        recommendedStudio: parsed.recommendedStudio || 'image_studio',
        masterEnhancedPrompt: parsed.masterEnhancedPrompt || prompt,
        cinematicDirectives: parsed.cinematicDirectives || {
          cameraMotion: 'Dynamic 360 Orbit',
          lighting: 'Volumetric studio lighting with warm rim highlights',
          aspectRatio: '16:9',
          fps: 60,
          colorGrade: 'Hollywood Arri Alexa 8K LUT',
          vfxElements: 'Subtle atmospheric haze and cinematic dust motes',
        },
        storyAndDialogue: parsed.storyAndDialogue || {
          sceneTitle: `${prompt.slice(0, 30)} - Scene Master`,
          logline: `A visually striking sequence centered on ${prompt}.`,
          characterBeats: ['Entrance into scene', 'Heroic peak action', 'Cinematic resolve'],
          dialogueSnippet: 'Ab waqt aa gaya hai kuch bada karne ka!',
        },
        musicAndAudio: parsed.musicAndAudio || {
          genre: 'Epic Cinematic Hybrid',
          bpm: 124,
          musicalKey: 'D Minor',
          soundFx: ['Sub-drop impact', 'Atmospheric risers'],
          voiceStyle: 'Deep Cinematic Narrator',
        },
        threeDimParams: parsed.threeDimParams || {
          meshTopology: 'Quad-Dominant (20k polys)',
          boneCount: 52,
          shaderStyle: 'Unreal Engine 5 PBR',
          materialPbr: 'Roughness 0.35, Metallic 0.7',
        },
        documentPlan: parsed.documentPlan || {
          summary: `Project roadmap for ${prompt}.`,
          actionItems: ['Generate High-Res Assets', 'Direct Cinematic Sequence', 'Final Master Polish'],
        },
        activeAiConsensus,
        suggestedExecutions,
      };
    } catch (err) {
      console.warn('Gemini Master AI Orchestration fallback:', err);
    }
  }

  // Fallback Rule-Based Orchestration
  const masterEnhancedPrompt = `Masterpiece ultra-photorealistic 8K cinematic render of ${prompt}, ${detectedUniverse}, intricate character textures, hyper-detailed anatomical geometry, volumetric rim lighting, 35mm f/1.4 cinematic lens, ray-traced ambient occlusion, Unreal Engine 5 render quality, award-winning composition, crystal sharp focus, no blur, no low-quality artifacts`;

  return {
    success: true,
    originalPrompt: prompt,
    detectedSubject,
    detectedUniverse,
    aiMode,
    recommendedStudio: promptLower.includes('video') || promptLower.includes('film') ? 'video_audio' : promptLower.includes('music') || promptLower.includes('song') ? 'song_studio' : 'image_studio',
    masterEnhancedPrompt,
    cinematicDirectives: {
      cameraMotion: 'Slow Anamorphic Push-In with 35mm Depth of Field',
      lighting: 'Volumetric cinematic sunlight with golden rim lighting and dust particles',
      aspectRatio: '16:9',
      fps: 60,
      colorGrade: 'Hollywood 8K Cinematic HDR LUT',
      vfxElements: 'Ray-traced reflections, volumetric atmospheric fog, lens flare',
    },
    storyAndDialogue: {
      sceneTitle: `${prompt.slice(0, 35)} - Master Sequence`,
      logline: `An epic cinematic depiction bringing ${prompt} to life with maximum visual fidelity.`,
      characterBeats: [
        'Establishing panoramic shot revealing scale and atmosphere',
        'Heroic focal action sequence with dramatic lighting',
        'Intense resolution with stylized lingering camera focus',
      ],
      dialogueSnippet: 'Ye shuruat hai ek naye yug ki... Witness the power!',
    },
    musicAndAudio: {
      genre: 'Epic Hybrid Orchestral & Sub-Bass',
      bpm: 128,
      musicalKey: 'D Minor',
      soundFx: ['Heavy 808 Sub-Drop', 'Cinematic Cinematic Brass Swell', 'Whoosh Transition'],
      voiceStyle: 'Deep Resonance Studio Voice',
    },
    threeDimParams: {
      meshTopology: 'Quad Mesh Game-Ready (24,000 Polys)',
      boneCount: 54,
      shaderStyle: 'Unreal Engine 5 Lumen PBR Material',
      materialPbr: 'Roughness: 0.32, Metallic: 0.85, Subsurface: 0.15',
    },
    documentPlan: {
      summary: `Automated Multi-AI master blueprint generated for "${prompt}".`,
      actionItems: ['Render 8K Visual Keyframe', 'Encode 60fps Motion Plate', 'Assemble Audio & Narrative Mix'],
    },
    activeAiConsensus: [
      { engineName: 'Gemini 3.8 Flash Reasoner', role: 'Context & Semantic Classifier', status: 'active', latencyMs: 65 },
      { engineName: 'Flux 1.1 Neural Diffusion', role: '8K Photoreal Visual Synthesis', status: 'ready', latencyMs: 120 },
      { engineName: 'Pollinations Multi-Node Engine', role: 'Zero-Stall Instant Fallback', status: 'ready', latencyMs: 40 },
      { engineName: 'Audio Synthesis Matrix', role: 'Harmonic Beats & Vocals', status: 'ready', latencyMs: 95 },
      { engineName: 'Cinematic Camera Director', role: 'Spatial Composition & Lighting', status: 'ready', latencyMs: 50 },
    ],
    suggestedExecutions: [
      {
        label: '🖼️ Render 8K Master Image',
        targetStudio: 'image_studio',
        actionType: 'render_image',
        payload: { prompt: masterEnhancedPrompt, style: detectedUniverse, resolution: '8K', aspectRatio: '16:9' },
      },
      {
        label: '🎬 Generate 60fps Cinema Video',
        targetStudio: 'video_audio',
        actionType: 'render_video',
        payload: { prompt: masterEnhancedPrompt, cinematicStyle: 'Dynamic 360 Orbit', resolution: '8K', fps: 60 },
      },
      {
        label: '📜 Create Storyboard Script',
        targetStudio: 'film_studio',
        actionType: 'generate_script',
        payload: { title: `${prompt.slice(0, 30)}`, logline: `Sequence for ${prompt}` },
      },
    ],
  };
}

/**
 * Generates a valid, playable RIFF PCM 16-bit mono WAV Data URL on the server as an instant fallback
 * when Gemini TTS is unavailable or rate-limited.
 */
export function generateServerWavDataUrl(
  label: string = 'studio_voice',
  durationSec: number = 4,
  pitchShiftSemitones: number = 0
): string {
  const sampleRate = 24000;
  const numSamples = Math.max(1, Math.floor(sampleRate * durationSec));
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  buffer.writeUInt16LE(1, 20);  // AudioFormat (1 = PCM)
  buffer.writeUInt16LE(1, 22);  // NumChannels (1 = Mono)
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // ByteRate
  buffer.writeUInt16LE(2, 32);  // BlockAlign
  buffer.writeUInt16LE(16, 34); // BitsPerSample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let hash = 0;
  for (let i = 0; i < label.length; i++) {
    hash = (hash * 31 + label.charCodeAt(i)) & 0xffff;
  }
  const pitchFactor = Math.pow(2, pitchShiftSemitones / 12);
  const baseFreq = (165 + (hash % 90)) * pitchFactor;
  const notes = [1, 1.25, 1.5, 1.25, 1.125, 1.5, 1.25, 1];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const step = Math.floor(t * 2.5) % notes.length;
    const freq = baseFreq * notes[step];
    const syllabicEnv = 0.45 + 0.55 * Math.abs(Math.sin(2 * Math.PI * 3.2 * t));
    const fadeEnv = Math.min(1, t * 12) * Math.min(1, (durationSec - t) * 8);
    const fundamental = Math.sin(2 * Math.PI * freq * t);
    const formant1 = 0.4 * Math.sin(2 * Math.PI * freq * 2 * t);
    const formant2 = 0.2 * Math.sin(2 * Math.PI * freq * 3 * t);
    const sample = Math.max(-1, Math.min(1, (fundamental + formant1 + formant2) * 0.32 * syllabicEnv * fadeEnv));
    buffer.writeInt16LE(Math.floor(sample * 32767), 44 + i * 2);
  }

  return `data:audio/wav;base64,${buffer.toString('base64')}`;
}

const TTS_CACHE_MAX_ENTRIES = 80;
const ttsAudioCache = new Map<string, { audioUrl: string; modelUsed: string }>();
const ttsQuotaCooldownUntil = new Map<string, number>();

function isQuotaError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message || err || '');
  const status = (err as { status?: number | string })?.status;
  return (
    status === 429 ||
    status === 'RESOURCE_EXHAUSTED' ||
    msg.includes('"code":429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota')
  );
}

function parseRetryDelayMs(err: unknown): number {
  const msg = String((err as { message?: string })?.message || err || '');
  const retrySecMatch = msg.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  if (retrySecMatch) {
    const ms = Math.ceil(parseFloat(retrySecMatch[1]) * 1000);
    return Math.min(24 * 60 * 60 * 1000, Math.max(60 * 1000, ms));
  }
  const humanMatch = msg.match(/Please retry in\s+(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/i);
  if (humanMatch && (humanMatch[1] || humanMatch[2] || humanMatch[3])) {
    const hours = Number(humanMatch[1] || 0);
    const mins = Number(humanMatch[2] || 0);
    const secs = Number(humanMatch[3] || 0);
    const ms = Math.ceil((hours * 3600 + mins * 60 + secs) * 1000);
    if (ms > 0) return Math.min(24 * 60 * 60 * 1000, Math.max(60 * 1000, ms));
  }
  return 15 * 60 * 1000;
}

function setTtsCache(key: string, value: { audioUrl: string; modelUsed: string }) {
  if (ttsAudioCache.size >= TTS_CACHE_MAX_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey) ttsAudioCache.delete(oldestKey);
  }
  ttsAudioCache.set(key, value);
}

export async function generateAiSpeech(params: {
  text: string;
  voicePreset?: string;
  pitchShift?: number;
}): Promise<{ audioUrl: string; modelUsed: string }> {
  const { text, voicePreset = 'Zephyr', pitchShift = 0 } = params;
  const cleanText = (text || 'Welcome to iCALLOG Universal AI Studio.').slice(0, 1200);
  const client = getGeminiClient();

  // Map studio voice presets to valid Gemini prebuilt voice names
  const presetLower = voicePreset.toLowerCase();
  let voiceName = 'Zephyr';
  if (presetLower.includes('kore') || presetLower.includes('scarlett') || presetLower.includes('female') || presetLower.includes('maya')) {
    voiceName = 'Kore';
  } else if (presetLower.includes('puck') || presetLower.includes('energetic') || presetLower.includes('anime')) {
    voiceName = 'Puck';
  } else if (presetLower.includes('fenrir') || presetLower.includes('trailer') || presetLower.includes('deep') || presetLower.includes('morgan')) {
    voiceName = 'Fenrir';
  } else if (presetLower.includes('charon') || presetLower.includes('narrator') || presetLower.includes('cyber')) {
    voiceName = 'Charon';
  }

  const cacheKey = `${voiceName}|${pitchShift}|${cleanText}`;
  const cached = ttsAudioCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const ttsModel = 'gemini-3.8-flash-lite-tts';
  const cooldownUntil = ttsQuotaCooldownUntil.get(ttsModel) || 0;
  const now = Date.now();

  if (client && now >= cooldownUntil) {
    try {
      const response = await client.models.generateContent({
        model: ttsModel,
        contents: [{ parts: [{ text: cleanText }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inlineData?.data) {
        const mime = inlineData.mimeType || 'audio/wav';
        const result = {
          audioUrl: `data:${mime};base64,${inlineData.data}`,
          modelUsed: ttsModel,
        };
        setTtsCache(cacheKey, result);
        return result;
      }
    } catch (err) {
      if (isQuotaError(err)) {
        const cooldownMs = parseRetryDelayMs(err);
        ttsQuotaCooldownUntil.set(ttsModel, Date.now() + cooldownMs);
        const cooldownMins = Math.max(1, Math.round(cooldownMs / 60000));
        console.warn(
          `Gemini TTS (${ttsModel}) daily quota reached; pausing remote TTS calls for ~${cooldownMins}m and using local WAV fallback.`
        );
      } else {
        console.warn(`Gemini TTS (${ttsModel}) fallback: ${getShortErrorReason(err)}`);
      }
    }
  }

  const estDuration = Math.min(10, Math.max(3, Math.ceil(cleanText.split(/\s+/).length / 3)));
  const fallbackResult = {
    audioUrl: generateServerWavDataUrl(`${voicePreset}:${cleanText.slice(0, 40)}`, estDuration, pitchShift),
    modelUsed: 'icallog-harmonic-wav-synth',
  };
  return fallbackResult;
}

export interface RefineStudioPromptPayload {
  currentPrompt: string;
  fixInstruction?: string;
  targetStudio?: string;
  genre?: string;
  lowLagMode?: boolean;
}

export async function refineStudioPromptInstant(payload: RefineStudioPromptPayload): Promise<{
  refinedPrompt: string;
  appliedChanges: string[];
  modelUsed: string;
}> {
  const {
    currentPrompt = '',
    fixInstruction = '',
    targetStudio = 'game_studio',
    genre = 'arcade_fast',
    lowLagMode = true,
  } = payload;

  const base = currentPrompt.trim() || 'Fast neon arcade adventure';
  const fix = fixInstruction.trim();
  const client = getGeminiClient();

  if (client) {
    const modelsToTry = ['gemini-helium', 'gemini-flash-latest'];
    for (const modelName of modelsToTry) {
      try {
        const response = await client.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `You are an expert multi-modal creative studio prompt architect.
Target Studio: ${targetStudio}
Selected Genre/Mood: ${genre}
Performance Mode: ${lowLagMode ? 'Ultra-Fast Low-Lag Lightweight Mode' : 'High-Detail Studio Mode'}
Original Idea / Current Prompt: "${base}"
${fix ? `User Disliked / Requested Instant Fix: "${fix}"` : 'Task: Expand and enhance this prompt with rich, actionable details tailored to the target studio.'}

Rewrite and return ONLY the improved, expanded single-paragraph prompt in clear English (preserving any specific Hindi/Desi character names, songs, or cultural terms the user wrote). Incorporate the user's requested fix directly so the undesired aspect is replaced immediately.`,
                },
              ],
            },
          ],
        });

        const text = (response.text || '').trim().replace(/^["']|["']$/g, '');
        if (text.length > 12) {
          return {
            refinedPrompt: text,
            appliedChanges: [
              fix ? `Applied fix: ${fix}` : 'Expanded core prompt details',
              `Genre tuned: ${genre}`,
              lowLagMode ? 'Optimized for fast low-lag execution' : 'Full studio fidelity enabled',
            ],
            modelUsed: modelName,
          };
        }
      } catch (err) {
        console.warn(`Gemini refineStudioPromptInstant (${modelName}) fallback:`, err);
      }
    }
  }

  const perfTag = lowLagMode
    ? 'lightweight fast 60fps low-graphic arcade optimization, crisp responsive controls, zero lag on mobile and PC'
    : 'cinematic high-detail studio fidelity, volumetric lighting, rich textures';
  const genreTag = genre ? `${genre.replace(/_/g, ' ')} genre aesthetic` : 'all-genre creative style';
  const fixClause = fix ? `, modified specifically to: ${fix}` : ', expanded with dynamic pacing, expressive style, and clear creative direction';

  return {
    refinedPrompt: `${base} — ${genreTag}, ${perfTag}${fixClause}.`,
    appliedChanges: [
      fix ? `Applied instant fix: ${fix}` : 'Expanded prompt structure',
      `Genre: ${genre}`,
      lowLagMode ? 'Low-lag fast mode active' : 'High-detail mode active',
    ],
    modelUsed: 'icallog-instant-prompt-architect',
  };
}

export interface ReleaseRadarItem {
  id: string;
  title: string;
  category: 'movie' | 'series' | 'animation' | 'cartoon' | 'anime' | 'game' | 'music' | '3d_docs';
  genre: string;
  region: string;
  releaseWindow: string;
  platform: string;
  isExplicit18?: boolean;
  summary: string;
  highlights: string[];
  creativePrompt: string;
  songOrAudioVibe: string;
  sourceUrl?: string;
}

const CURATED_LATEST_RELEASES: ReleaseRadarItem[] = [
  {
    id: 'rel_mov_1',
    title: 'Dune: Messiah — IMAX Sci-Fi Epic',
    category: 'movie',
    genre: 'Sci-Fi / Action Epic',
    region: 'Hollywood / Global',
    releaseWindow: '2026 Tentpole Release',
    platform: 'Theaters & IMAX',
    summary: 'Monumental desert warfare, prophetic intrigue, and sweeping anamorphic sci-fi visuals across Arrakis.',
    highlights: ['Anamorphic desert vistas', 'Hans-style tribal synth percussion', 'High-speed ornithopter dogfights'],
    creativePrompt: 'Epic desert sci-fi battle over golden sand dunes with ornithopter flyers, amber haze, crisp 60fps action',
    songOrAudioVibe: 'Deep desert taiko drums, duduk melody & sub-bass synth pulse (108 BPM)',
  },
  {
    id: 'rel_mov_2',
    title: 'War 2 / Alpha Universe Spy Thriller',
    category: 'movie',
    genre: 'Bollywood Mass Action / Spy',
    region: 'India (Hindi / Pan-India)',
    releaseWindow: 'New Theatrical & OTT Buzz',
    platform: 'Theaters / Prime / YRF',
    summary: 'High-octane global espionage chase sequences, rooftop combat, and chartbuster dance-anthem energy.',
    highlights: ['Superbike highway chase', 'Bilingual mass dialogues', 'High-BPM dhol + electronic brass score'],
    creativePrompt: 'High-speed supercar and jetpack spy chase across neon Mumbai and Tokyo rooftops, mass action blockbuster',
    songOrAudioVibe: 'Bollywood EDM Spy Theme with dholak drops & electric guitar riffs (132 BPM)',
  },
  {
    id: 'rel_ser_1',
    title: 'Stranger Chronicles & Cyber Citadel S2',
    category: 'series',
    genre: 'Sci-Fi Mystery / Thriller Series',
    region: 'Global OTT',
    releaseWindow: 'Streaming Now — New Season',
    platform: 'Netflix / Prime Video / JioHotstar',
    summary: 'Episodic supernatural & cyber-thriller mystery with synthwave retro atmosphere and cliffhanger twists.',
    highlights: ['8-episode binge arc', '80s analog synth soundtrack', 'Co-op squad survival mechanics'],
    creativePrompt: 'Retro 80s neon town mystery at midnight with red lightning rift in sky, synthwave thriller atmosphere',
    songOrAudioVibe: 'Retro analog arpeggiator synthwave theme (118 BPM)',
  },
  {
    id: 'rel_ser_18',
    title: 'Crimson Velvet: Midnight Syndicate (Uncensored 18+)',
    category: 'series',
    genre: 'Mature Neo-Noir / Dark Crime Thriller 18+',
    region: 'Global OTT (18+ Mature)',
    releaseWindow: 'New Unrated Streaming Drop',
    platform: 'Adult / Mature OTT Originals',
    isExplicit18: true,
    summary: 'Unrestricted neo-noir underworld drama blending passionate intrigue, rain-soaked penthouse suspense, and visceral action.',
    highlights: ['Uncensored 18+ noir storytelling', 'Moody crimson & cyan lighting', 'Sultry sax + dark trap soundtrack'],
    creativePrompt: 'Mature 18+ neo-noir penthouse lounge in pouring neon rain, crimson velvet shadows, high-stakes crime thriller',
    songOrAudioVibe: 'Dark sensual R&B trap beat with midnight saxophone solo (92 BPM)',
  },
  {
    id: 'rel_ani_1',
    title: 'Beyond the Spider-Verse / Wild Robot Next Chapter',
    category: 'animation',
    genre: '3D Stylized CGI Feature Animation',
    region: 'Global Animation',
    releaseWindow: 'Latest Animation Showcase',
    platform: 'Theaters & Digital',
    summary: 'Frame-stepped comic-book halftone shaders blended with painterly 3D lighting and kinetic acrobatics.',
    highlights: ['Comic halftone + painterly 3D', 'Zero-lag stylized WebGL look', 'Dynamic parkour & web-swing physics'],
    creativePrompt: 'Stylized comic-book 3D animated hero leaping across colorful futuristic skyline with halftone ink bursts',
    songOrAudioVibe: 'Upbeat hip-hop breakbeat with orchestral strings (126 BPM)',
  },
  {
    id: 'rel_car_1',
    title: 'Motu Patlu: Cyber Furfuri Nagar & Toon All-Stars',
    category: 'cartoon',
    genre: 'Fast Comedy / Adventure Cartoon',
    region: 'India & Global Kids/Family',
    releaseWindow: 'New TV & Streaming Episodes',
    platform: 'Nickelodeon / Cartoon Network / YouTube',
    summary: 'Slapstick gadget chases, samosa power-ups, colorful 2D/3D toon physics, and instant arcade fun for every device.',
    highlights: ['Fast colorful low-lag visuals', 'Samosa turbo boost mechanic', 'Catchy Hindi/English cartoon hook'],
    creativePrompt: 'Colorful fast-paced cartoon runner chase in futuristic Furfuri Nagar market collecting golden samosas',
    songOrAudioVibe: 'Playful bouncy cartoon dhol + xylophone comedy rhythm (136 BPM)',
  },
  {
    id: 'rel_anm_1',
    title: 'Demon Slayer: Infinity Castle & Solo Leveling Arise Arc',
    category: 'anime',
    genre: 'Shonen Dark Action Anime',
    region: 'Japan / Global Simulcast',
    releaseWindow: 'Top Seasonal Anime Release',
    platform: 'Crunchyroll / Netflix / Theaters',
    summary: 'Explosive katana breathing VFX, shadow monarch summons, shifting gravity castles, and 60fps boss raids.',
    highlights: ['Fluid elemental sword slashes', 'Boss raid arena combat', 'Orchestral choir + rock anime OP'],
    creativePrompt: 'Anime shadow swordsman unleashing glowing blue flame slash inside infinite shifting wooden castle arena',
    songOrAudioVibe: 'High-energy J-Rock anime opening with taiko drums & violin solo (148 BPM)',
  },
  {
    id: 'rel_gam_1',
    title: 'GTA VI Vice Neon & Hyper-Arcade Indie Wave',
    category: 'game',
    genre: 'Open-World Racing / Fast Arcade Action',
    region: 'Global Gaming (Mobile / PC / Console)',
    releaseWindow: '2026 Hottest Gaming Radar',
    platform: 'PS5 / Xbox / PC / Mobile Touch & Gamepad',
    summary: 'Neon Vice highway turbo drifting, heist missions, and ultra-responsive controller + mobile touch arcade modes.',
    highlights: ['Full Bluetooth Gamepad & Touch Joystick', 'Low-graphic 60fps arcade mode', 'Custom neon vehicle & weapon tuning'],
    creativePrompt: 'Fast low-lag retro-neon Vice highway turbo car racing game with nitro boosts, police chases, and synthwave',
    songOrAudioVibe: '8-Bit Chiptune + Miami Synthwave Outrun bassline (130 BPM)',
  },
  {
    id: 'rel_gam_18',
    title: 'Blood Moon Slasher Arena 18+ (Uncensored Arcade)',
    category: 'game',
    genre: 'Mature 18+ Survival Horror Arcade',
    region: 'Global Indie / Unrated',
    releaseWindow: 'New Uncensored Arcade Drop',
    platform: 'Browser HTML5 / Controller / Mobile Touch',
    isExplicit18: true,
    summary: 'Fast zero-lag top-down 18+ crimson survival arena with relentless monster swarms, blade dashes, and gore pixel FX.',
    highlights: ['Ultra-lightweight 60fps on any phone', 'Joystick + Touch + Gamepad ready', 'Uncensored dark horror pixel splatter'],
    creativePrompt: 'Fast low-graphic 18+ dark horror slasher survival arcade game under blood moon with monster waves and blade dash',
    songOrAudioVibe: 'Dark industrial synth metal pulse (142 BPM)',
  },
  {
    id: 'rel_mus_1',
    title: 'Arijit × Punjabi Afro-Trap & Viral Reels Chartbusters',
    category: 'music',
    genre: 'Bollywood Soul / Punjabi Drill / Global Pop',
    region: 'India & Global Charts',
    releaseWindow: 'This Week Trending Audio & Lyrics',
    platform: 'Spotify / YouTube Music / Reels',
    summary: 'Hook-driven Hindi-Punjabi fusion anthems, soulful midnight ballads, and AI-expandable verse/chorus lyrics.',
    highlights: ['Expandable Verse + Chorus + Rap Bridge', '808 bass + acoustic guitar fusion', 'Ready for Song Studio vocal & stem mix'],
    creativePrompt: 'Soulful Hindi-Punjabi midnight highway anthem with warm acoustic guitar, heavy 808 drop, and catchy hook lyrics',
    songOrAudioVibe: '124 BPM Desi Afro-Trap with melodic vocal chorus',
  },
  {
    id: 'rel_3dd_1',
    title: 'WebGL Low-Poly Avatar Pack & Interactive AI Pitch Decks',
    category: '3d_docs',
    genre: '3D Rigged Assets + Expandable Docs/Slides',
    region: 'Global Creator Suite',
    releaseWindow: 'Latest Studio Engine Pack',
    platform: 'iCALLOG 3D Engine & Office Suite',
    summary: 'Lightweight mobile-friendly 3D rigged characters paired with auto-expanding Film Proposals, Game GDDs, and Slide Decks.',
    highlights: ['Zero-lag low-poly 3D skeletal rigs', '1-click expandable Docs, PPT & Sheets', 'Direct GLTF/HTML/DOC export'],
    creativePrompt: 'Lightweight low-poly cyberpunk mech character rig with glowing cyan visor + complete Game Design Document & pitch slides',
    songOrAudioVibe: 'Clean ambient futuristic UI soundscape (96 BPM)',
  },
];

export async function fetchLiveLatestReleases(params: {
  category?: string;
  region?: string;
  query?: string;
  includeExplicit?: boolean;
}): Promise<{
  items: ReleaseRadarItem[];
  liveSummary: string;
  sources: Array<{ title: string; url: string }>;
  isLiveGrounded: boolean;
}> {
  const { category = 'all', region = 'all', query = '', includeExplicit = true } = params;
  const client = getGeminiClient();

  let filteredCurated = CURATED_LATEST_RELEASES.filter((item) => {
    if (!includeExplicit && item.isExplicit18) return false;
    if (category !== 'all' && item.category !== category) return false;
    if (region !== 'all' && !item.region.toLowerCase().includes(region.toLowerCase())) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.genre.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (filteredCurated.length === 0) {
    filteredCurated = CURATED_LATEST_RELEASES.filter((item) => includeExplicit || !item.isExplicit18);
  }

  if (client) {
    const modelsToTry = ['gemini-helium', 'gemini-flash-latest'];
    for (const modelName of modelsToTry) {
      try {
        const searchTopic = query.trim()
          ? query.trim()
          : category === 'all'
          ? 'latest new movies, web series, anime, cartoons, animation, video games, and hit songs released recently in 2026'
          : `latest new ${category} releases trending right now in 2026 (${region === 'all' ? 'Global and India' : region})`;

        const response = await client.models.generateContent({
          model: modelName,
          contents: `Search the web and give a concise, exciting bulleted radar of the latest real releases and trending titles for: ${searchTopic}.
For each title include: Title, Category (Movie / Series / Anime / Cartoon / Animation / Game / Song), Platform/Where to watch or play, and a 1-line vibe description.`,
          config: {
            tools: [{ googleSearch: {} }],
          },
        });

        const liveSummary = (response.text || '').trim();
        const chunks = (response.candidates?.[0]?.groundingMetadata?.groundingChunks || []) as Array<{
          web?: { uri?: string; title?: string };
        }>;
        const sources = chunks
          .filter((c) => c.web?.uri)
          .map((c) => ({
            title: c.web?.title || 'Web Source',
            url: c.web?.uri || '',
          }))
          .slice(0, 6);

        if (liveSummary) {
          return {
            items: filteredCurated,
            liveSummary,
            sources,
            isLiveGrounded: true,
          };
        }
      } catch (err) {
        console.warn(`Live Google Search Grounding fallback (${modelName}):`, err);
      }
    }
  }

  return {
    items: filteredCurated,
    liveSummary:
      'Showing curated 2026 Entertainment, Gaming, Anime, Cartoon, Music & 3D Release Radar. Click any release card below to expand details or instantly build an inspired Game, Image, Video, Song, 3D Model, or Document!',
    sources: [],
    isLiveGrounded: false,
  };
}

export interface DynamicTutorialStep {
  stepNumber: number;
  heading: string;
  instruction: string;
  visualCue: string;
}

export interface DynamicFeatureShowcaseResult {
  id: string;
  featureId: string;
  targetTab: string;
  category: 'creative_ai' | '3d_modeling' | 'video_editing' | 'prompt_engineering';
  tutorialTitle: string;
  badgeLabel: string;
  summary: string;
  narrationScript: string;
  samplePrompt: string;
  steps: DynamicTutorialStep[];
  showcaseImageUrl: string;
  showcaseImagePrompt: string;
  videoPreviewUrl: string;
  audioNarrationUrl?: string;
  createdAt: string;
}

const FEATURE_VIDEO_STREAMS: Record<string, string> = {
  game_studio: 'https://media.w3.org/2010/05/bunny/trailer.mp4',
  film_studio: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
  song_studio: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  media_mixer: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/friday.mp4',
  '3d_engine': 'https://media.w3.org/2010/05/video/movie_300.mp4',
  office_suite: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/friday.mp4',
  image_studio: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
};

interface CachedShowcaseSpec {
  tutorialTitle: string;
  targetTab: string;
  category: 'creative_ai' | '3d_modeling' | 'video_editing' | 'prompt_engineering';
  badgeLabel: string;
  summary: string;
  narrationScript: string;
  samplePrompt: string;
  showcaseImagePrompt: string;
  steps: DynamicTutorialStep[];
}

const showcaseSpecCache = new Map<string, { expiresAt: number; data: CachedShowcaseSpec }>();
const showcaseModelCooldownUntil = new Map<string, number>();

export async function generateDynamicFeatureTutorialShowcase(params: {
  featureId?: string;
  category?: 'creative_ai' | '3d_modeling' | 'video_editing' | 'prompt_engineering';
  customTopic?: string;
  style?: string;
}): Promise<DynamicFeatureShowcaseResult> {
  const featureId = params.featureId || 'game_studio';
  const topicText = (params.customTopic || '').trim() || `Core workflow and creative power of ${featureId.replace(/_/g, ' ')}`;
  const visualStyle = params.style || 'Editorial Studio Photography & Crisp Digital Render';
  const client = getGeminiClient();

  let defaultCat: 'creative_ai' | '3d_modeling' | 'video_editing' | 'prompt_engineering' =
    params.category ||
    (['3d_engine', 'holo_sculpt_3d', 'metaverse_world'].includes(featureId)
      ? '3d_modeling'
      : ['film_studio', 'media_mixer', 'video_audio', 'auto_dubbing', 'manga_storyboard'].includes(featureId)
      ? 'video_editing'
      : featureId === 'quantum_director'
      ? 'prompt_engineering'
      : 'creative_ai');

  let tutorialTitle = `Mastering ${topicText}`;
  let targetTab = featureId;
  let badgeLabel = 'AI Tutorial & Showcase';
  let summary = `Step-by-step interactive walkthrough showing how to prompt, customize genre & description, and refine outputs in ${featureId.replace(/_/g, ' ')}.`;
  let narrationScript = `ICALL-OG studio me aap prompt, genre aur description box ki madad se kuch hi seconds me ${topicText} tayyar kar sakte hain, aur pasand na aane par turant expand karke badal sakte hain.`;
  let samplePrompt = `${topicText} with high-contrast lighting, rich detail, and smooth execution`;
  let showcaseImagePrompt = `Modern creative studio showcase demonstrating ${topicText}, crisp screen interface and studio lighting, ${visualStyle}`;
  let steps: DynamicTutorialStep[] = [
    {
      stepNumber: 1,
      heading: 'Enter Concept & Choose Genre',
      instruction: 'Type your core idea and pick your exact genre (Arcade, Cinema, Anime, Song, 3D, Docs, or 18+ Noir).',
      visualCue: 'Prompt + Genre Picker',
    },
    {
      stepNumber: 2,
      heading: 'Detail in the Description Box',
      instruction: 'Use 1-click AI Auto-Fill or write specific scene, rhythm, or gameplay rules in the Description Box.',
      visualCue: 'Structured Description Box',
    },
    {
      stepNumber: 3,
      heading: 'Instant Expand, Export & Vault Sync',
      instruction: 'Refine anything instantly with Expand Fix, then download or save directly to Projects Hub & Cloud Vault.',
      visualCue: 'Live Output & Export',
    },
  ];

  if (client) {
    const promptInput = `Create a concise, practical AI video tutorial storyboard and visual image showcase specification for our creative platform ICALL-OG.
Selected Studio ID: "${featureId}"
User Topic / Feature Focus: "${topicText}"
Visual Style Preference: "${visualStyle}"

Platform context: ICALL-OG offers 32+ integrated creative studios including Zero-Lag 60FPS Arcade Game Maker (with Touch, D-Pad, Gamepad & WebM Clip Recorder), Film/Series/Anime/Cartoon Screenplay & Storyboard Suite, A-Z Song & Lyrics Studio, Image+Video Media Mixture Studio, 3D WebGL 17-Bone Rigging & Metaverse, Expandable Office Docs/PPT/Excel, Brand Identity Cards/Fonts, and Latest Releases Radar. Every feature includes a Genre + Theme + Description Box and Instant Refine.`;

    const jsonSchema = {
      type: 'object',
      properties: {
        tutorialTitle: { type: 'string' },
        targetTab: {
          type: 'string',
          description:
            'One of: game_studio, film_studio, manga_storyboard, song_studio, media_mixer, 3d_engine, holo_sculpt_3d, metaverse_world, quantum_director, office_suite, design_studio, image_studio, video_audio, auto_dubbing, pro_camera, latest_releases',
        },
        category: {
          type: 'string',
          description: 'One of: creative_ai, 3d_modeling, video_editing, prompt_engineering',
        },
        badgeLabel: { type: 'string' },
        summary: { type: 'string' },
        narrationScript: {
          type: 'string',
          description: 'Natural 2-sentence Hinglish + English narration script for voiceover.',
        },
        samplePrompt: {
          type: 'string',
          description: 'Ready-to-use detailed creative prompt the user can launch directly in the target studio.',
        },
        showcaseImagePrompt: {
          type: 'string',
          description: 'Detailed visual scene prompt showcasing this creative feature in action.',
        },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              stepNumber: { type: 'integer' },
              heading: { type: 'string' },
              instruction: { type: 'string' },
              visualCue: { type: 'string' },
            },
            required: ['stepNumber', 'heading', 'instruction', 'visualCue'],
          },
        },
      },
      required: [
        'tutorialTitle',
        'targetTab',
        'category',
        'badgeLabel',
        'summary',
        'narrationScript',
        'samplePrompt',
        'showcaseImagePrompt',
        'steps',
      ],
    };

    const modelsToTry: Array<{ model: string; thinkingLevel: 'minimal' | 'low' }> = [
      { model: 'gemini-helium', thinkingLevel: 'minimal' },
      { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
    ];

    const cacheKey = `${featureId}|${topicText.toLowerCase()}|${visualStyle.toLowerCase()}`;
    const cachedSpec = showcaseSpecCache.get(cacheKey);
    if (cachedSpec && Date.now() < cachedSpec.expiresAt) {
      tutorialTitle = cachedSpec.data.tutorialTitle;
      targetTab = cachedSpec.data.targetTab;
      if (!params.category) defaultCat = cachedSpec.data.category;
      badgeLabel = cachedSpec.data.badgeLabel;
      summary = cachedSpec.data.summary;
      narrationScript = cachedSpec.data.narrationScript;
      samplePrompt = cachedSpec.data.samplePrompt;
      showcaseImagePrompt = cachedSpec.data.showcaseImagePrompt;
      steps = cachedSpec.data.steps;
    } else {
      let structuredLoaded = false;
      for (const candidate of modelsToTry) {
        if (structuredLoaded) break;
        const cooldownUntil = showcaseModelCooldownUntil.get(candidate.model) || 0;
        if (Date.now() < cooldownUntil) continue;
        try {
          const interaction = await client.interactions.create(
            {
              model: candidate.model,
              input: promptInput,
              store: false,
              generation_config: {
                thinking_level: candidate.thinkingLevel,
              },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: jsonSchema,
              },
            },
            { timeout: 22000, maxRetries: 0 }
          );

          const rawText = (interaction.output_text || '').trim();
          if (!rawText) continue;
          const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
          const parsed = JSON.parse(cleaned);
          if (parsed.tutorialTitle) tutorialTitle = parsed.tutorialTitle;
          if (parsed.targetTab) targetTab = parsed.targetTab;
          if (
            !params.category &&
            ['creative_ai', '3d_modeling', 'video_editing', 'prompt_engineering'].includes(parsed.category)
          ) {
            defaultCat = parsed.category;
          }
          if (parsed.badgeLabel) badgeLabel = parsed.badgeLabel;
          if (parsed.summary) summary = parsed.summary;
          if (parsed.narrationScript) narrationScript = parsed.narrationScript;
          if (parsed.samplePrompt) samplePrompt = parsed.samplePrompt;
          if (parsed.showcaseImagePrompt) showcaseImagePrompt = parsed.showcaseImagePrompt;
          if (Array.isArray(parsed.steps) && parsed.steps.length > 0) {
            steps = parsed.steps.slice(0, 4);
          }
          if (showcaseSpecCache.size >= 40) {
            const oldestKey = showcaseSpecCache.keys().next().value;
            if (oldestKey) showcaseSpecCache.delete(oldestKey);
          }
          showcaseSpecCache.set(cacheKey, {
            expiresAt: Date.now() + 5 * 60 * 1000,
            data: {
              tutorialTitle,
              targetTab,
              category: defaultCat,
              badgeLabel,
              summary,
              narrationScript,
              samplePrompt,
              showcaseImagePrompt,
              steps,
            },
          });
          structuredLoaded = true;
        } catch (err) {
          showcaseModelCooldownUntil.set(candidate.model, Date.now() + 2 * 60 * 1000);
          const reason = getShortErrorReason(err);
          const isTimeout = /timeout|aborted/i.test(reason);
          if (isTimeout) {
            console.info(
              `generateDynamicFeatureTutorialShowcase (${candidate.model}) slow response; using curated fallback (2m cooldown).`
            );
          } else {
            console.warn(
              `generateDynamicFeatureTutorialShowcase (${candidate.model}) fallback: ${reason}`
            );
          }
        }
      }
    }
  }

  // Generate dynamic AI Showcase Image & AI Narration Voiceover in parallel with soft timeouts
  const [imgRes, speechRes] = await Promise.all([
    withSoftTimeout(
      generateAiImage({
        prompt: showcaseImagePrompt,
        style: visualStyle,
        resolution: '4K',
        aspectRatio: '16:9',
      }).catch(() => ({
        imageUrl: '',
        prompt: showcaseImagePrompt,
        source: 'fallback',
      })),
      15000,
      {
        imageUrl: '',
        prompt: showcaseImagePrompt,
        source: 'timeout-fallback',
      }
    ),
    withSoftTimeout(
      generateAiSpeech({
        text: narrationScript,
        voicePreset: 'Zephyr (Studio)',
      }).catch(() => ({
        audioUrl: '',
        modelUsed: 'fallback',
      })),
      15000,
      {
        audioUrl: '',
        modelUsed: 'timeout-fallback',
      }
    ),
  ]);

  const videoPreviewUrl =
    FEATURE_VIDEO_STREAMS[targetTab] ||
    FEATURE_VIDEO_STREAMS[featureId] ||
    'https://media.w3.org/2010/05/sintel/trailer.mp4';

  return {
    id: `dyn_showcase_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    featureId,
    targetTab,
    category: defaultCat,
    tutorialTitle,
    badgeLabel,
    summary,
    narrationScript,
    samplePrompt,
    steps,
    showcaseImageUrl: imgRes.source === 'local-fallback' ? '' : imgRes.imageUrl,
    showcaseImagePrompt,
    videoPreviewUrl,
    audioNarrationUrl: speechRes.audioUrl || undefined,
    createdAt: new Date().toISOString(),
  };
}

export interface SelfEvolvedModulePayload {
  prompt: string;
  category?: 'tool' | 'calculator' | 'game' | 'tracker' | 'utility' | 'creative';
  previousCode?: string;
  feedback?: string;
  runtimeError?: string;
}

export interface SelfEvolvedModuleOutput {
  title: string;
  description: string;
  icon: string;
  category: 'tool' | 'calculator' | 'game' | 'tracker' | 'utility' | 'creative';
  code: string;
  source: 'gemini-helium' | 'fallback';
}

export async function generateSelfEvolvedModule(
  payload: SelfEvolvedModulePayload
): Promise<SelfEvolvedModuleOutput> {
  const prompt = (payload.prompt || '').trim().slice(0, 1200);
  const category = payload.category || 'tool';
  const previousCode = (payload.previousCode || '').slice(0, 28000);
  const feedback = (payload.feedback || '').trim().slice(0, 800);
  const runtimeError = (payload.runtimeError || '').trim().slice(0, 800);

  const client = getGeminiClient();
  if (!client) {
    return {
      title: prompt.slice(0, 56) || 'Evolved Module',
      description: 'Generated locally while remote AI model is unavailable.',
      icon: '⚡',
      category,
      code: '',
      source: 'fallback',
    };
  }

  const modeLines: string[] = [];
  if (previousCode) {
    modeLines.push('EXISTING HTML MODULE TO EVOLVE/REPAIR:\n' + previousCode);
  }
  if (runtimeError) {
    modeLines.push('RUNTIME ERROR REPORTED BY SANDBOX (MUST FIX):\n' + runtimeError);
  }
  if (feedback) {
    modeLines.push('USER IMPROVEMENT / FEEDBACK REQUEST:\n' + feedback);
  }

  const instruction = `You are building a single, completely self-contained HTML5 + inline CSS + inline vanilla JavaScript mini-app that runs inside a strict sandboxed iframe (<iframe sandbox="allow-scripts"> with connect-src 'none').

USER REQUEST:
"${prompt}"
Target Category: "${category}"

${modeLines.join('\n\n')}

STRICT SAFETY & RELIABILITY RULES:
1. Output a complete valid <!doctype html> document with all CSS in <style> and all JS in a single <script> tag at the end of <body>.
2. ZERO external dependencies: no CDN links, no <script src>, no external fonts, no external image URLs.
3. ZERO blocked APIs: do NOT use localStorage, sessionStorage, document.cookie, fetch, XMLHttpRequest, WebSocket, eval, new Function, window.parent, window.top, or document.write.
4. Keep state in plain JS variables in memory.
5. Prefer textContent / createElement instead of innerHTML when rendering user input.
6. Give every <input>, <select>, and <textarea> a unique id and name attribute.
7. Design a clean, modern dark UI (#0b1120 background, #111827 card, #06b6d4 cyan accent, #f8fafc text, rounded corners, responsive layout) that works smoothly on mobile and desktop with zero console errors.`;

  const schema = {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Short 2-5 word title for the mini-app.' },
      description: { type: 'string', description: 'One concise sentence explaining what it does.' },
      icon: { type: 'string', description: 'A single emoji representing the mini-app.' },
      category: {
        type: 'string',
        description: 'One of: tool, calculator, game, tracker, utility, creative',
      },
      htmlCode: {
        type: 'string',
        description: 'Complete self-contained HTML/CSS/JS document following every rule.',
      },
    },
    required: ['title', 'description', 'icon', 'category', 'htmlCode'],
  };

  try {
    const interaction = await client.interactions.create(
      {
        model: 'gemini-helium',
        input: instruction,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      },
      { timeout: 25000, maxRetries: 0 }
    );

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      throw new Error('Empty AI response');
    }
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    const validCategories = ['tool', 'calculator', 'game', 'tracker', 'utility', 'creative'];
    const outCat = validCategories.includes(parsed.category) ? parsed.category : category;
    const htmlCode = typeof parsed.htmlCode === 'string' ? parsed.htmlCode.trim() : '';
    if (!htmlCode) {
      throw new Error('No HTML generated');
    }

    return {
      title: String(parsed.title || prompt.slice(0, 48)).slice(0, 72),
      description: String(parsed.description || 'Sandboxed interactive feature module.').slice(0, 220),
      icon: String(parsed.icon || '⚡').slice(0, 6),
      category: outCat,
      code: htmlCode.slice(0, 75000),
      source: 'gemini-helium',
    };
  } catch (err) {
    console.warn(`generateSelfEvolvedModule fallback: ${getShortErrorReason(err)}`);
    return {
      title: prompt.slice(0, 56) || 'Evolved Module',
      description: 'Generated locally while remote AI model is unavailable.',
      icon: '⚡',
      category,
      code: '',
      source: 'fallback',
    };
  }
}
