import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function createTtsClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message: 'Gemini API key error or insufficient permissions. Please verify your API key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|quota|429|billing|paid/i.test(raw)) {
    return {
      status: 429,
      message: 'Gemini API quota or paid-tier billing requirement reached for this model. Check Settings > Secrets for a billing-enabled API key.',
    };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return {
      status: 404,
      message: `Requested Gemini model unavailable: ${raw}`,
    };
  }
  return { status: 500, message: raw || 'Gemini API request failed.' };
}

export async function enhanceImagePrompt(prompt: string, style: string, aspectRatio: string): Promise<string> {
  const ai = createAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Enhance this image generation prompt for maximum visual richness, crisp lighting, composition, and texture while preserving the user's exact intent.
User prompt: "${prompt}"
Selected Art Style: ${style}
Target Aspect Ratio: ${aspectRatio}
Return ONLY the enhanced prompt text (no quotes, no preamble, max 160 words).`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  return (response.text ?? prompt).trim();
}

export async function generateImageWithGemini(prompt: string, style: string, aspectRatio: string) {
  const ai = createAiClient();
  const mappedRatio = aspectRatio === '4:5' ? '3:4' : aspectRatio;
  const allowedRatios = ['1:1', '3:4', '4:3', '9:16', '16:9'];
  const safeRatio = allowedRatios.includes(mappedRatio) ? mappedRatio : '1:1';

  const fullPrompt = `${prompt}. Visual style: ${style}. High detail, cohesive lighting, cinematic composition${aspectRatio === '4:5' ? ', vertical 4:5 portrait framing' : ''}.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite-image',
    contents: {
      parts: [{ text: fullPrompt }],
    },
    config: {
      imageConfig: {
        aspectRatio: safeRatio,
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      return {
        imageUrl: `data:${mime};base64,${part.inlineData.data}`,
        mimeType: mime,
        usedPrompt: fullPrompt,
      };
    }
  }

  const textFallback = response.text?.trim();
  throw new Error(
    textFallback
      ? `Image generation returned text instead of an image: ${textFallback}`
      : 'Image generation did not return an image payload. Please adjust your prompt and try again.'
  );
}

export async function translateToHindi(text: string): Promise<string> {
  const ai = createAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Translate the following Islamic Farman / wisdom statement accurately and respectfully into clear Hindi (Devanagari script). Preserve the meaning faithfully without adding commentary.
Text: "${text}"
Return ONLY the Hindi translation.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  return (response.text ?? '').trim();
}

export interface FarmanStoryInput {
  farmanId: string;
  topic: string;
  urdu: string;
  arabic?: string;
  english: string;
  source: string;
  style?: string;
}

export async function generateThreeSceneFarmanStory(input: FarmanStoryInput) {
  const ai = createAiClient();
  const styleLabel = input.style || '3D Pixar Style';

  const prompt = `Create a complete, connected 3-Scene cartoon story based strictly on this verified Farman:
Topic: ${input.topic}
Farman (Urdu): ${input.urdu}
Farman (Arabic): ${input.arabic || 'N/A'}
Farman (English): ${input.english}
Source: ${input.source}
Art Style: ${styleLabel}

Follow this exact 3-Scene structure:
- Scene 1 (Problem): Character 1 is worried, angry, or facing a real everyday difficulty. Clear expressive emotion and fitting background.
- Scene 2 (Advice): Character 2 (calm, wise elder/mentor or friend) patiently explains the importance of this topic and conveys the Farman simply. SAME exact character designs, clothes, colors, and ages as Scene 1.
- Scene 3 (Farman & Solution): Both characters together, Character 2 shares the Farman, Character 1 understands and applies it with a positive happy ending. The Farman text is visually featured/honored.

CRITICAL RULES:
1. Keep character descriptions (face, hair, beard/hijab if any, clothes, exact colors, ages) 100% consistent across all 3 scenes.
2. Every imagePrompt must be a rich, self-contained English AI image prompt ready to copy-paste into an image generator, repeating the full character visual anchors and ${styleLabel} rendering details.
3. fullStoryUrdu and each scene's voiceOverUrdu must be written in natural, respectful, clear Urdu script.
4. Keep voiceOverUrdu concise and engaging for voice narration.
5. For EACH of the 3 scenes, also write a standalone 10-second video prompt (videoPrompt10s) divided second-by-second (0s-1s, 1s-2s, ..., 9s-10s) so each scene can be used as its own separate 10-second AI video prompt.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Compelling story title in Urdu and English' },
          fullStoryUrdu: { type: Type.STRING, description: 'Complete short story in simple, engaging Urdu' },
          charactersSummary: { type: Type.STRING, description: 'Detailed consistent visual profiles (face, clothes, colors, age) for Character 1 and Character 2 used identically across all 3 scenes' },
          bgmSuggestion: { type: Type.STRING, description: 'Background music mood and tempo suggestion' },
          transitions: { type: Type.STRING, description: 'Video editing transitions between Scene 1 -> Scene 2 -> Scene 3' },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                sceneRole: { type: Type.STRING },
                sceneTitle: { type: Type.STRING },
                descriptionUrdu: { type: Type.STRING },
                imagePrompt: { type: Type.STRING },
                videoPrompt10s: {
                  type: Type.STRING,
                  description: 'Standalone 10-second video prompt for this scene divided second-by-second (0s-1s to 9s-10s)',
                },
                characterConsistencyNote: { type: Type.STRING },
                cameraAngle: { type: Type.STRING },
                backgroundAndLighting: { type: Type.STRING },
                expressions: { type: Type.STRING },
                voiceOverUrdu: { type: Type.STRING },
              },
            },
          },
        },
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  return {
    farmanId: input.farmanId,
    farmanUrdu: input.urdu,
    farmanArabic: input.arabic || '',
    ...parsed,
  };
}

export interface UploadedPhotoPayload {
  mimeType: string;
  data: string; // raw base64 without data: prefix or full data URL
}

export interface CartoonPromptInput {
  mode: 'image' | 'video' | 'short3d' | 'short2d';
  topic: string;
  whatHappened: string;
  count: number;
  aspectRatio: string;
  style: string;
  promptPhotos?: UploadedPhotoPayload[][]; // [promptIndex 0..2][photoIndex 0..1]
  targetPromptIndex?: 1 | 2 | 3; // optional: generate/regenerate a single separate 10s prompt
}

function parseDataUrlToInlinePart(photo: UploadedPhotoPayload) {
  let mimeType = photo.mimeType || 'image/jpeg';
  let base64 = photo.data || '';
  const match = /^data:([^;]+);base64,(.+)$/.exec(base64);
  if (match) {
    mimeType = match[1];
    base64 = match[2];
  }
  if (!base64) return null;
  return {
    inlineData: {
      mimeType,
      data: base64,
    },
  };
}

export async function generateCartoonPrompts(input: CartoonPromptInput) {
  const ai = createAiClient();
  const isImageMode = input.mode === 'image';
  const targetCount = isImageMode ? Math.min(Math.max(input.count, 1), 15) : 3;
  const resolvedStyle =
    input.mode === 'short3d' ? '3D Pixar Cartoon' : input.mode === 'short2d' ? '2D Cartoon' : input.style;

  const systemInstruction = `You are a master AI video director and prompt engineer.
Rules:
1. Do NOT ask for or invent unnecessary manual character reference sheets when reference photos are provided — inspect the uploaded photos directly and describe the exact motion, action, expressions, lighting, and transitions between Photo 1 and Photo 2 of each prompt.
2. Each generated video prompt MUST be completely SEPARATE, independent, and standalone (never reference "the previous clip" or merge prompts together — the user pastes each prompt individually into an AI video tool).
3. Every prompt MUST be 10 seconds long (10 Seconds) and MUST be divided into EXACTLY 10 individual 1-second steps (second 1 through second 10: 0s-1s, 1s-2s, ..., 9s-10s) clearly specifying what happens in every single second.
4. Inside masterPrompt, include a complete standalone 10-second prompt formatted cleanly with the 0s-1s through 9s-10s action flow so the user can copy-paste that single prompt directly.
5. Keep any Urdu dialogue concise (max 8-10 words) and directly tied to the scene.`;

  if (!isImageMode) {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    const groups = Array.isArray(input.promptPhotos) ? input.promptPhotos.slice(0, 3) : [];
    const photoSummaryLines: string[] = [];
    const indicesToGenerate = input.targetPromptIndex ? [input.targetPromptIndex - 1] : [0, 1, 2];

    for (const pIdx of indicesToGenerate) {
      const photos = Array.isArray(groups[pIdx]) ? groups[pIdx].slice(0, 2) : [];
      if (photos.length > 0) {
        photoSummaryLines.push(`Prompt ${pIdx + 1}: ${photos.length} photo(s) attached below.`);
        parts.push({
          text: `Reference Photo(s) specifically for SEPARATE PROMPT ${pIdx + 1} (10-second clip ${pIdx + 1}):`,
        });
        photos.forEach((ph, imgIdx) => {
          const inlinePart = parseDataUrlToInlinePart(ph);
          if (inlinePart) {
            parts.push({ text: `Prompt ${pIdx + 1} - Photo ${imgIdx + 1}:` });
            parts.push(inlinePart);
          }
        });
      } else {
        photoSummaryLines.push(`Prompt ${pIdx + 1}: No photo attached — generate from topic/story.`);
      }
    }

    const instructionText = input.targetPromptIndex
      ? `Generate ONLY 1 SEPARATE Video Prompt for Prompt #${input.targetPromptIndex} (promptNumber: ${input.targetPromptIndex}).
This prompt MUST be 10 seconds long, standalone, and divided second-by-second into 10 individual seconds (Second 1 to Second 10).`
      : `Generate EXACTLY 3 SEPARATE, STANDALONE Video Prompts (Prompt 1, Prompt 2, Prompt 3).
Each prompt MUST be completely independent and standalone (10 seconds each), and MUST be divided second-by-second into 10 individual seconds (Second 1 to Second 10) explaining clearly what happens in every single second.`;

    parts.push({
      text: `${instructionText}

Topic / Title: ${input.topic}
Story / Context: ${input.whatHappened}
Aspect Ratio: ${input.aspectRatio}
Visual Style: ${resolvedStyle}
Uploaded Photos Mapping:
${photoSummaryLines.join('\n')}

CRITICAL REQUIREMENTS:
- Produce "prompts" array with ${input.targetPromptIndex ? `1 item (promptNumber: ${input.targetPromptIndex})` : 'EXACTLY 3 separate items (promptNumber: 1, 2, 3)'}.
- Each prompt item MUST have "duration": "10 Seconds".
- Each prompt item MUST inspect ONLY its own 2 uploaded photos (Photo 1 -> Photo 2) if provided, describing how the 10-second clip animates from Photo 1 to Photo 2 with NO manual character reference needed.
- Each prompt item MUST include "seconds": an array of EXACTLY 10 objects (second: 1 to 10, timeRange: "0s-1s" through "9s-10s") detailing action (what happens in that exact second), camera, and audioOrDialogue.
- Each prompt item MUST include "masterPrompt": a complete, standalone, ready-to-paste 10-second video prompt containing the full visual description and 0s-10s progression for that clip alone.`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            style: { type: Type.STRING },
            totalDuration: { type: Type.STRING },
            prompts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  promptNumber: { type: Type.INTEGER },
                  promptTitle: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  photoBridgeSummary: { type: Type.STRING },
                  masterPrompt: { type: Type.STRING },
                  seconds: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        second: { type: Type.INTEGER },
                        timeRange: { type: Type.STRING },
                        action: { type: Type.STRING },
                        camera: { type: Type.STRING },
                        audioOrDialogue: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    });
    return JSON.parse((response.text ?? '{}').trim());
  }

  const prompt = `Generate exactly ${targetCount} connected sequential cartoon animation image prompts.
Topic: ${input.topic}
What Happened: ${input.whatHappened}
Size / Aspect Ratio: ${input.aspectRatio}
Art Style: ${resolvedStyle}
Keep Urdu dialogue very short (max 8-10 words, 1-2 lines).`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          style: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                sceneTitle: { type: Type.STRING },
                detailedPrompt: { type: Type.STRING },
                expressions: { type: Type.STRING },
                cameraAngle: { type: Type.STRING },
                background: { type: Type.STRING },
                lighting: { type: Type.STRING },
                dialogueUrdu: { type: Type.STRING },
                animationInstructions: { type: Type.STRING },
              },
            },
          },
        },
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
    },
  });
  return JSON.parse((response.text ?? '{}').trim());
}

export async function generateSpeechAudio(params: {
  text: string;
  language: 'ur' | 'ar' | 'en';
  gender: 'male' | 'female';
  mood: 'Calm' | 'Motivational' | 'Storytelling';
  speed: 'Slow' | 'Normal' | 'Fast';
}) {
  const ttsAi = createTtsClient();
  const voiceName = params.gender === 'female' ? 'Kore' : 'Charon';
  const langLabel = params.language === 'ar' ? 'Arabic' : params.language === 'ur' ? 'Urdu' : 'English';
  const styleDesc = `${params.mood} ${langLabel} voice-over narration, ${params.speed.toLowerCase()} pacing, clear articulation`;

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text,
            speechMetadata: {
              style: styleDesc,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('TTS service did not return an audio buffer.');
  }
  return {
    audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
    mimeType: 'audio/wav',
  };
}
