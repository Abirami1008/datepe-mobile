
import { File as ExpoFile } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

// const API_URL =
//   Platform.OS === 'android'
//     ? 'http://127.0.0.1:5000'
//     : 'http://localhost:5000';

const API_URL = 'https://datepe-mobile.onrender.com';

type PhotoAnalysis = {
  suitability: string;
  score: number;
  summary: string;
  lighting_clarity: string;
  background_framing: string;
  suggestions: string[];
};

export default function HomeScreen() {
  const scrollViewRef = useRef<ScrollViewInstance>(null);

  const [photo, setPhoto] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] =
    useState<ImagePicker.ImagePickerAsset | null>(null);

  const [errorMessage, setErrorMessage] = useState('');
  const [uploadMessage, setUploadMessage] = useState('');
  const [analysis, setAnalysis] = useState<PhotoAnalysis | null>(null);

  const [isChecking, setIsChecking] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Select and validate photo
  const choosePhoto = async () => {
    try {
      setErrorMessage('');
      setUploadMessage('');
      setAnalysis(null);

      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setErrorMessage(
          'Please allow photo library access to continue.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (result.canceled) {
        return;
      }

      const selectedPhoto = result.assets[0];

      if (!selectedPhoto) {
        setErrorMessage(
          'Unable to select the photo. Please try again.'
        );
        return;
      }

      // Validate image format
      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
      ];

      const mimeType = (
        selectedPhoto.mimeType ||
        (selectedPhoto as any).file?.type ||
        ''
      ).toLowerCase();

      if (!allowedTypes.includes(mimeType)) {
        setErrorMessage(
          'Invalid format. Please select JPG, PNG or WEBP.'
        );
        return;
      }

      // Validate image size
      setIsChecking(true);

      let imageSize =
        selectedPhoto.fileSize ??
        (selectedPhoto as any).file?.size;

      if (imageSize == null) {
        const response = await fetch(selectedPhoto.uri);

        if (!response.ok) {
          throw new Error('Unable to read selected image.');
        }

        const blob = await response.blob();
        imageSize = blob.size;
      }

      if (imageSize > MAX_FILE_SIZE) {
        setErrorMessage(
          `Image size is ${(imageSize / (1024 * 1024)).toFixed(2)} MB. Maximum allowed size is 5 MB.`
        );
        return;
      }

      // Accept valid image
      setPhoto(selectedPhoto.uri);
      setSelectedAsset(selectedPhoto);
      setErrorMessage('');
      setUploadMessage('');
    } catch (error) {
      console.error('Photo selection error:', error);

      setErrorMessage(
        'Unable to validate this image. Please select another photo.'
      );
    } finally {
      setIsChecking(false);
    }
  };

  // Create multipart form data
  const createPhotoFormData = async () => {
    if (!selectedAsset) {
      throw new Error('Please select a photo first.');
    }

    const formData = new FormData();

    if (Platform.OS === 'web') {
      const webFile = (selectedAsset as any).file as
        | File
        | undefined;

      if (webFile) {
        formData.append('photo', webFile, webFile.name);
      } else {
        const imageResponse = await fetch(selectedAsset.uri);
        const imageBlob = await imageResponse.blob();

        formData.append(
          'photo',
          imageBlob,
          selectedAsset.fileName || 'profile-photo.jpg'
        );
      }
    } else {
      const nativeFile = new ExpoFile(selectedAsset.uri);

      formData.append(
        'photo',
        nativeFile,
        selectedAsset.fileName || 'profile-photo.jpg'
      );
    }

    return formData;
  };

  // Analyse selected photo
  const analyzePhoto = async () => {
    if (!selectedAsset) {
      setErrorMessage('Please select a photo first.');
      return;
    }

    try {
      setIsAnalyzing(true);
      setErrorMessage('');
      setUploadMessage('');
      setAnalysis(null);

      const formData = await createPhotoFormData();

      const response = await fetch(
        `${API_URL}/api/analyze-photo`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Photo analysis failed.'
        );
      }

      setAnalysis(result.analysis);
    } catch (error) {
      console.error('Photo analysis error:', error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to analyse the photo. Please try again.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Remove selected photo
  const removePhoto = () => {
    setPhoto(null);
    setSelectedAsset(null);
    setErrorMessage('');
    setUploadMessage('');
    setAnalysis(null);

    scrollViewRef.current?.scrollTo({
      y: 0,
      animated: true,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.container}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>D</Text>
          </View>

          <Text style={styles.brand}>DatePe</Text>

          <Text style={styles.tagline}>
            Make your first impression count.
          </Text>
        </View>

        {/* Photo Selection Card */}
        <View style={styles.uploadCard}>
          <View style={styles.uploadIcon}>
            <Text style={styles.camera}>📷</Text>
          </View>

          <Text style={styles.uploadTitle}>
            {photo
              ? 'Your selected photo'
              : 'Upload your profile photo'}
          </Text>

          <Text style={styles.uploadDescription}>
            Choose a clear photo for analysis.
          </Text>

          {/* Image Preview */}
          {photo && (
            <Image
              source={{ uri: photo }}
              style={styles.preview}
              resizeMode="cover"
            />
          )}

          {/* Choose Photo Button */}
          <Pressable
            style={[
              styles.uploadButton,
              (isChecking || isUploading || isAnalyzing) &&
                styles.disabledButton,
            ]}
            onPress={choosePhoto}
            disabled={
              isChecking || isUploading || isAnalyzing
            }
          >
            {isChecking ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.uploadButtonText}>
                {photo
                  ? 'Choose Another Photo'
                  : '+ Choose a Photo'}
              </Text>
            )}
          </Pressable>

          {/* Analyse Photo Button */}
          {photo && (
            <Pressable
              style={[
                styles.uploadButton,
                styles.analyzeButton,
                (isAnalyzing || isUploading) &&
                  styles.disabledButton,
              ]}
              onPress={analyzePhoto}
              disabled={
                isAnalyzing || isUploading || isChecking
              }
            >
              {isAnalyzing ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color="#FFFFFF" />
                  <Text style={styles.uploadButtonText}>
                    Analysing your photo...
                  </Text>
                </View>
              ) : (
                <Text style={styles.uploadButtonText}>
                  Analyse My Photo
                </Text>
              )}
            </Pressable>
          )}

          {/* Remove Photo Button */}
          {photo && (
            <Pressable
              onPress={removePhoto}
              style={styles.removeButton}
              disabled={isUploading || isAnalyzing}
            >
              <Text style={styles.removeText}>
                Remove Photo
              </Text>
            </Pressable>
          )}

          {/* Error Message */}
          {errorMessage !== '' && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>
                ⚠ {errorMessage}
              </Text>
            </View>
          )}

          {/* Success Message */}
          {uploadMessage !== '' && (
            <View style={styles.successBox}>
              <Text style={styles.successText}>
                ✓ {uploadMessage}
              </Text>
            </View>
          )}

          <Text style={styles.fileInfo}>
            JPG, PNG or WEBP · Maximum 5 MB
          </Text>
        </View>

        {/* Photo Analysis Results */}
        {analysis && (
          <View
            style={styles.analysisCard}
            onLayout={(event) => {
              scrollViewRef.current?.scrollTo({
                y: event.nativeEvent.layout.y,
                animated: true,
              });
            }}
          >
            <Text style={styles.resultHeading}>
              Your Photo Analysis
            </Text>

            <View style={styles.scoreContainer}>
              <Text style={styles.scoreLabel}>
                Photo Quality Score
              </Text>

              <Text style={styles.score}>
                {analysis.score}/10
              </Text>
            </View>

            <View
              style={[
                styles.verdictBox,
                analysis.suitability.toLowerCase() === 'suitable'
                  ? styles.suitableBox
                  : styles.improvementBox,
              ]}
            >
              <Text style={styles.verdict}>
                {analysis.suitability}
              </Text>
            </View>

            <Text style={styles.resultSectionTitle}>
              Summary
            </Text>

            <Text style={styles.resultDescription}>
              {analysis.summary}
            </Text>

            <Text style={styles.resultSectionTitle}>
              Lighting & Clarity
            </Text>

            <Text style={styles.resultDescription}>
              {analysis.lighting_clarity}
            </Text>

            <Text style={styles.resultSectionTitle}>
              Background & Framing
            </Text>

            <Text style={styles.resultDescription}>
              {analysis.background_framing}
            </Text>

            <Text style={styles.resultSectionTitle}>
              Suggestions to Improve
            </Text>

            {analysis.suggestions?.map(
              (suggestion, index) => (
                <View
                  key={index}
                  style={styles.suggestionRow}
                >
                  <Text style={styles.suggestionNumber}>
                    {index + 1}.
                  </Text>

                  <Text style={styles.suggestionText}>
                    {suggestion}
                  </Text>
                </View>
              )
            )}

            <Text style={styles.resultFooter}>
              Feedback is based on photo quality, not
              attractiveness or personal identity.
            </Text>
          </View>
        )}

        {/* Privacy Information */}
        <View style={styles.privacy}>
          <Text style={styles.privacyText}>
            🔒 Your photo is analysed for photo quality,
            not attractiveness or personal identity.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8F7FF',
  },

  container: {
    padding: 22,
    paddingBottom: 40,
  },

  header: {
    alignItems: 'center',
    marginTop: 15,
    marginBottom: 30,
  },

  logo: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#6845D8',
    justifyContent: 'center',
    alignItems: 'center',
  },

  logoText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
  },

  brand: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#241A43',
    marginTop: 8,
  },

  tagline: {
    fontSize: 10,
    letterSpacing: 2,
    color: '#887DA8',
    marginTop: 5,
  },

  welcome: {
    marginBottom: 25,
  },

  heading: {
    fontSize: 32,
    lineHeight: 39,
    fontWeight: 'bold',
    color: '#241A43',
  },

  description: {
    fontSize: 15,
    lineHeight: 23,
    color: '#777187',
    marginTop: 12,
  },

  uploadCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E1FA',
    marginBottom: 30,
  },

  uploadIcon: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: '#F0EBFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  camera: {
    fontSize: 30,
  },

  uploadTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#241A43',
    marginTop: 18,
  },

  uploadDescription: {
    fontSize: 13,
    color: '#777187',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },

  preview: {
    width: 190,
    height: 190,
    borderRadius: 15,
    marginTop: 18,
  },

  uploadButton: {
    backgroundColor: '#6845D8',
    paddingVertical: 15,
    paddingHorizontal: 28,
    borderRadius: 12,
    marginTop: 22,
    width: '100%',
    alignItems: 'center',
  },

  backendButton: {
    backgroundColor: '#30264B',
    marginTop: 12,
  },

  analyzeButton: {
    backgroundColor: '#267A57',
    marginTop: 12,
  },

  disabledButton: {
    opacity: 0.6,
  },

  uploadButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  removeButton: {
    marginTop: 12,
    padding: 8,
  },

  removeText: {
    color: '#D04455',
    fontSize: 13,
    fontWeight: '600',
  },

  errorBox: {
    width: '100%',
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#F5B8B8',
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
  },

  errorText: {
    color: '#C62828',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '600',
  },

  successBox: {
    width: '100%',
    backgroundColor: '#E8F7EC',
    borderWidth: 1,
    borderColor: '#A5D6B0',
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
  },

  successText: {
    color: '#247A3D',
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },

  fileInfo: {
    fontSize: 11,
    color: '#9992A8',
    marginTop: 13,
  },

  analysisCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E8E1FA',
    marginBottom: 30,
  },

  resultHeading: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#241A43',
    marginBottom: 18,
  },

  scoreContainer: {
    backgroundColor: '#F3EFFF',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
  },

  scoreLabel: {
    color: '#66578D',
    fontSize: 13,
    fontWeight: '600',
  },

  score: {
    color: '#6845D8',
    fontSize: 36,
    fontWeight: 'bold',
    marginTop: 5,
  },

  verdictBox: {
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
    alignItems: 'center',
  },

  suitableBox: {
    backgroundColor: '#E8F7EC',
  },

  improvementBox: {
    backgroundColor: '#FFF3E0',
  },

  verdict: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#30264B',
  },

  resultSectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#30264B',
    marginTop: 20,
    marginBottom: 7,
  },

  resultDescription: {
    fontSize: 13,
    lineHeight: 21,
    color: '#777187',
  },

  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 9,
  },

  suggestionNumber: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#6845D8',
    marginRight: 9,
  },

  suggestionText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    color: '#777187',
  },

  resultFooter: {
    fontSize: 11,
    lineHeight: 17,
    color: '#887DA8',
    marginTop: 20,
    textAlign: 'center',
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#241A43',
    marginBottom: 15,
  },

  featureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  featureIcon: {
    fontSize: 25,
    marginRight: 15,
  },

  featureText: {
    flex: 1,
  },

  featureTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#30264B',
  },

  featureDescription: {
    fontSize: 12,
    color: '#827B91',
    marginTop: 5,
  },

  privacy: {
    backgroundColor: '#EFEBFA',
    borderRadius: 12,
    padding: 15,
    marginTop: 12,
  },

  privacyText: {
    color: '#66578D',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
  },
});
