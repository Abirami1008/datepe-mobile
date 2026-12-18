# DatePe – Profile Photo Analysis App

DatePe is a mobile application that helps users check the quality of their dating profile photos and understand how they can improve them.

I built this project using React Native and Expo for the mobile application, with Node.js and Express for the backend. It allows users to select a photo, upload it and receive feedback about its quality.

## Features

- Select and preview a photo before uploading.
- Remove or change the selected photo.
- Validate image type and file size.
- Analyse photo quality and display a score out of 10.
- Show feedback about face visibility, sharpness, lighting and background.
- Provide practical suggestions to improve the photo.
- Display whether the photo is suitable or needs improvement.

## Technologies Used

**Frontend**
- React Native
- Expo
- TypeScript

**Backend**
- Node.js
- Express.js
- Multer
- Google Gemini API

## How It Works

1. The user selects a photo from the device.
2. The app validates the selected image.
3. The image is sent to the backend using FormData.
4. The backend processes the image and requests a quality assessment.
5. The backend calculates the final score using the category scores.
6. The result and improvement suggestions are displayed in the app.

## Scoring Method

The overall photo quality score is calculated using four factors:

| Factor | Weight |
|---|---:|
| Face visibility | 35% |
| Sharpness | 30% |
| Lighting | 20% |
| Background and framing | 15% |

The score is adjusted based on certain image-quality limitations, such as severe blur or the absence of a visible person.

## Image Handling

Uploaded images are temporarily stored in memory using Multer. They are not permanently saved on the backend.

The Gemini API key is configured through an environment variable and kept on the backend rather than exposed in the mobile application.

## Running the Project

**Backend**

```bash
cd backend
npm install
```

Create a `.env` file in the backend folder and add:

```env
GEMINI_API_KEY=your_api_key
```

Start the backend:

```bash
npm start
```

**Frontend**

```bash
npm install
npx expo start
```

## What I Learned

While building this project, I got practical experience with React Native, connecting a mobile application to a backend API, handling image uploads using Multer and working with image analysis responses.

I also learned how to validate uploaded files, calculate scores on the backend and display the results clearly in a mobile application.

## Future Improvements

- Improve analysis response time and error handling.
- Add support for analysing multiple photos.
- Allow users to compare photo scores.

---

**Developed as part of the DatePe Full Stack Mobile App Developer assignment.**
