import React, {useEffect, useState} from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {statusCodes} from '@react-native-google-signin/google-signin';
import {
  configureGoogleSignIn,
  loginWithEmail,
  registerWithEmail,
  resetUserPassword,
  signInWithGoogleAccount,
} from '../src/services/authService';

const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    configureGoogleSignIn();
  }, []);

  const handleEmailAuth = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Validation', 'Please enter both email and password.');
      return;
    }
    if (isRegister && password.length < 6) {
      Alert.alert('Validation', 'Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        await registerWithEmail(email, password);
      } else {
        await loginWithEmail(email, password);
      }
    } catch (error) {
      Alert.alert('Authentication Error', error?.message || 'Unable to authenticate.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      Alert.alert('Reset Password', 'Please enter your email address first.');
      return;
    }
    try {
      await resetUserPassword(email);
      Alert.alert('Email Sent', 'Check your inbox to reset your password.');
    } catch (error) {
      Alert.alert('Reset Error', error?.message || 'Could not send reset email.');
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      await signInWithGoogleAccount();
    } catch (error) {
      if (error?.code === statusCodes.SIGN_IN_CANCELLED) {
        return;
      }
      if (error?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Error', 'Google Play Services not available or outdated.');
      } else {
        Alert.alert(
          'Google Sign-In Failed',
          `${error?.message || 'Sign-in error'} (Code: ${error?.code || 'N/A'})`,
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Welcome</Text>
          <Text style={styles.subtitle}>Taking-Note</Text>

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#888"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#888"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          {!isRegister && (
            <Pressable onPress={handleForgotPassword} style={styles.forgotWrap}>
              <Text style={styles.forgotText}>Forgot Password ?</Text>
            </Pressable>
          )}

          <Pressable
            onPress={handleEmailAuth}
            disabled={loading}
            style={({pressed}) => [
              styles.signInBtn,
              (pressed || loading) && styles.btnPressed,
            ]}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.signInText}>
                {isRegister ? 'Register' : 'Sign in'}
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => setIsRegister(prev => !prev)}
            style={styles.switchBtn}>
            <Text style={styles.switchText}>
              {isRegister
                ? 'Already have an account? Sign in'
                : "Don't have an account? Register"}
            </Text>
          </Pressable>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.orText}>Or Sign up With</Text>
            <View style={styles.dividerLine} />
          </View>

          <Pressable
            onPress={handleGoogleSignIn}
            disabled={loading}
            style={({pressed}) => [
              styles.googleCircle,
              pressed && styles.btnPressed,
            ]}>
            <Text style={styles.googleG}>G</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 28,
    justifyContent: 'center',
    paddingVertical: 32,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
    color: '#3F3F46',
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    color: '#52525B',
    marginTop: 8,
    marginBottom: 38,
  },
  input: {
    backgroundColor: '#F2F2F2',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
    fontSize: 14,
    color: '#111827',
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: 2,
    marginBottom: 24,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
  },
  signInBtn: {
    backgroundColor: '#F394EB',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    shadowColor: '#F394EB',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  btnPressed: {
    opacity: 0.8,
  },
  signInText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  switchBtn: {
    marginTop: 16,
    alignItems: 'center',
  },
  switchText: {
    fontSize: 13,
    color: '#4B5563',
    fontWeight: '500',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 26,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#F3D2F0',
  },
  orText: {
    textAlign: 'center',
    color: '#4B5563',
    fontSize: 12,
    fontWeight: '500',
    marginHorizontal: 12,
  },
  googleCircle: {
    alignSelf: 'center',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F4F4F5',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E4E4E7',
  },
  googleG: {
    fontSize: 24,
    fontWeight: '700',
    color: '#EA4335',
  },
});

export default LoginScreen;
