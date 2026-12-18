
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { GoogleGenAI } = require('@google/genai');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

app.use(cors());
app.use(express.json());

// Store uploaded images in memory
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG and WEBP images are allowed.'));
    }
  },
});

// Keep scores within 1–10
function clampScore(value) {
  const score = Number(value);

  if (!Number.isFinite(score)) {
    throw new Error('Invalid score returned during photo analysis.');
  }

  return Math.max(1, Math.min(10, Math.round(score)));
}

// Health API
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'DatePe backend is running successfully!',
  });
});

// Photo upload API
app.post('/api/upload-photo', upload.single('photo'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'Please upload a photo.',
    });
  }

  res.status(200).json({
    success: true,
    message: 'Photo uploaded successfully!',
    photo: {
      originalName: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
    },
  });
});

// Photo Analysis API
app.post('/api/analyze-photo', upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a photo for analysis.',
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        message: 'Analysis service is not configured.',
      });
    }

    const imageBase64 = req.file.buffer.toString('base64');

const prompt = `
You are DatePe's profile photo review assistant.

Evaluate only the technical quality and presentation
of the uploaded photograph.

IMPORTANT:
Examine the actual uploaded image carefully.
Do not assume a photo is sharp just because a face
is recognizable.
Do not give generous or default high scores.

ASSESS THESE FACTORS:

1. FACE VISIBILITY
- Is a person's face visible?
- Is the face sufficiently clear and in focus?
- Are facial details obscured by blur, darkness or obstruction?

2. SHARPNESS AND BLUR
- Examine actual image sharpness.
- Look for focus blur, motion blur and softness.
- Check whether facial details and edges are clear.
- A recognizable face does NOT mean the photo is sharp.
- Distinguish sharp images from noticeably blurry images.

3. LIGHTING
- Evaluate brightness, shadows and exposure.
- Check whether the subject is clearly illuminated.
- Penalize images where darkness hides important details.

4. BACKGROUND AND FRAMING
- Evaluate distractions and subject positioning.
- Check whether the main subject is clearly framed.

BLUR CLASSIFICATION:
Choose exactly one:
- None: Clear, sharp details.
- Slight: Minor softness; most details remain clear.
- Noticeable: Visible blur; facial or important details
  lack sharpness.
- Severe: Major blur; important details are difficult
  to distinguish.

SCORING:

Give four separate integer scores from 1 to 10:

- face_visibility_score
- sharpness_score
- lighting_score
- background_framing_score

Use these guidelines:

9-10: Excellent, clear technical quality.
7-8: Good quality with minor issues.
5-6: Average quality with noticeable issues.
3-4: Poor quality with significant issues.
1-2: Very poor quality.

STRICT SHARPNESS RULES:
- Blur None: sharpness_score can be 9-10.
- Blur Slight: sharpness_score must not exceed 8.
- Blur Noticeable: sharpness_score must not exceed 5.
- Blur Severe: sharpness_score must not exceed 3.
- A recognizable face must never automatically receive
  a high sharpness score.

STRICT LIGHTING RULES:
- Well illuminated: lighting_score 8-10.
- Slightly dim: lighting_score 6-7.
- Noticeably dark: lighting_score 4-5.
- Extremely dark: lighting_score 1-3.

OVERALL SCORE CONSISTENCY:

Calculate the overall score using these weights:
- Face visibility: 35%
- Sharpness: 30%
- Lighting: 20%
- Background and framing: 15%

The overall score must follow these additional limits:
- Noticeable blur: maximum overall score 5/10.
- Severe blur: maximum overall score 3/10.
- Noticeable blur AND lighting_score 5 or lower:
  maximum overall score 4/10.
- Severe darkness: maximum overall score 4/10.
- No visible person: maximum overall score 2/10.

Do not ignore these limits even if other categories
receive high scores.

IMPORTANT:
The backend will calculate the final weighted score.
Return honest category scores and accurate blur classification.
Do not invent an overall score.

PHOTO TYPE:
Identify as Portrait, Selfie, Group Photo or Other.
Set has_person to false if no person is visible.

FAIRNESS:
- Never judge attractiveness or beauty.
- Never identify a person.
- Never infer age, gender, race, ethnicity or religion.
- Never judge skin tone, body shape or disability.
- Do not penalize cultural clothing or head coverings.
- Do not infer personality or relationship status.
- Keep feedback respectful and practical.

RETURN ONLY VALID JSON:

{
  "has_person": true,
  "photo_type": "Portrait",
  "blur_level": "None",
  "face_visibility_score": 9,
  "sharpness_score": 9,
  "lighting_score": 8,
  "background_framing_score": 9,
  "face_visibility": "The face is clearly visible.",
  "lighting_clarity": "The image has good lighting.",
  "expression_eye_contact": "The face is presented clearly.",
  "background_framing": "The subject is well framed.",
  "summary": "A clear explanation of the photo quality.",
  "score_reason": "Explain the main technical strengths and weaknesses.",
  "suggestions": [
    "First practical suggestion.",
    "Second practical suggestion.",
    "Third practical suggestion."
  ]
}

Return exactly three practical suggestions.
Use short, natural sentences.
Do not include Markdown outside JSON.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [
        {
          inlineData: {
            mimeType: req.file.mimetype,
            data: imageBase64,
          },
        },
        {
          text: prompt,
        },
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const responseText = response.text;

    if (!responseText) {
      throw new Error('Analysis service returned an empty response.');
    }

    const result = JSON.parse(responseText);

    // Validate individual scores
    const faceScore = clampScore(result.face_visibility_score);
    const sharpnessScore = clampScore(result.sharpness_score);
    const lightingScore = clampScore(result.lighting_score);
    const framingScore = clampScore(result.background_framing_score);

    const hasPerson = result.has_person === true;

    const blurLevel = [
      'None',
      'Slight',
      'Noticeable',
      'Severe',
    ].includes(result.blur_level)
      ? result.blur_level
      : 'Noticeable';

    // Calculate the overall score in Node.js
    const weightedScore =
      faceScore * 0.35 +
      sharpnessScore * 0.30 +
      lightingScore * 0.20 +
      framingScore * 0.15;

    let finalScore = Math.round(weightedScore);

    // Apply strict quality limits
    if (!hasPerson) {
      finalScore = Math.min(finalScore, 2);
    } else {
      if (blurLevel === 'Severe') {
        finalScore = Math.min(finalScore, 3);
      } else if (blurLevel === 'Noticeable') {
        finalScore = Math.min(finalScore, 6);
      } else if (blurLevel === 'Slight') {
        finalScore = Math.min(finalScore, 8);
      }

      if (sharpnessScore <= 3) {
        finalScore = Math.min(finalScore, 4);
      } else if (sharpnessScore <= 5) {
        finalScore = Math.min(finalScore, 6);
      }
    }

    const suitability =
      hasPerson && finalScore >= 6
        ? 'Suitable'
        : 'Needs Improvement';

    const suggestions = Array.isArray(result.suggestions)
      ? result.suggestions.slice(0, 3)
      : [];

    while (suggestions.length < 3) {
      suggestions.push('Try taking the photo in better lighting.');
    }

    const analysis = {
      suitability,
      score: finalScore,
      photo_type: result.photo_type || 'Other',
      face_visibility: result.face_visibility || '',
      lighting_clarity: result.lighting_clarity || '',
      expression_eye_contact: result.expression_eye_contact || '',
      background_framing: result.background_framing || '',
      summary: result.summary || '',
      score_reason: result.score_reason || '',
      suggestions,
      score_breakdown: {
        face_visibility: faceScore,
        sharpness: sharpnessScore,
        lighting: lightingScore,
        background_framing: framingScore,
      },
    };

    console.log('Photo quality scores:', analysis.score_breakdown);
    console.log('Final photo score:', finalScore);
    console.log('Blur classification:', blurLevel);

    return res.status(200).json({
      success: true,
      message: 'Photo analysis completed successfully!',
      analysis,
    });

  } catch (error) {
    console.error('Photo analysis error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to analyse the photo. Please try again.',
    });
  }
});

// Error handling
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      message: 'Image size must not exceed 5 MB.',
    });
  }

  return res.status(400).json({
    success: false,
    message: err.message || 'Something went wrong.',
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`DatePe backend running on port ${PORT}`);
});
