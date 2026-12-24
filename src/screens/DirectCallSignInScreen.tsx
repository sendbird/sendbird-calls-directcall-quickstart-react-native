import messaging from '@react-native-firebase/messaging';
import React, { useReducer, useRef } from 'react';
import { Alert, Platform, ScrollView } from 'react-native';
import RNVoipPushNotification from 'react-native-voip-push-notification';

import { SendbirdCalls } from '@sendbird/calls-react-native';

import SignInForm from '../components/SignInForm';
import { useAuthContext } from '../contexts/AuthContext';
import { useLayoutEffectAsync } from '../hooks/useEffectAsync';
import AuthManager from '../libs/AuthManager';
import TokenManager from '../libs/TokenManager';
import { AppLogger } from '../utils/logger';

type Input = {
  userId: string;
  accessToken: string;
};
const DirectCallSignInScreen = () => {
  const { setCurrentUser } = useAuthContext();
  const [state, setState] = useReducer((prev: Input, next: Partial<Input>) => ({ ...prev, ...next }), {
    userId: 'DirectCall_' + Platform.OS,
    accessToken: '',
  });

  const isEdited = useRef(false);
  const onChange = (value: Partial<Input>) => {
    isEdited.current = true;
    setState(value);
  };

  useLayoutEffectAsync(async () => {
    const credential = await AuthManager.getSavedCredential();
    if (credential && !isEdited.current) {
      setState({ userId: credential.userId });
    }
  }, []);

  const authenticate = async (value: Input) => {
    const user = await SendbirdCalls.authenticate(value);
    try {
      await AuthManager.authenticate(value);
    } catch (e) {
      // The user is logged in, so continue. Only the user ID isn't filled in next time.
      AppLogger.warn('Failed to save the user ID:', e);
    }

    AppLogger.info('sendbird user:', user);
    return user;
  };

  const registerToken = async () => {
    if (Platform.OS === 'android') {
      const token = await messaging().getToken();
      await Promise.all([
        SendbirdCalls.registerPushToken(token, true),
        TokenManager.set({ value: token, type: 'fcm' }),
      ]);
      AppLogger.info('registered token:', TokenManager.token);
    }

    if (Platform.OS === 'ios') {
      RNVoipPushNotification.addEventListener('register', async (voipToken) => {
        // The token can be empty if iOS hasn't issued it yet. This event is sent again when it's ready.
        if (!voipToken) return;

        await Promise.all([
          SendbirdCalls.ios_registerVoIPPushToken(voipToken, true),
          TokenManager.set({ value: voipToken, type: 'voip' }),
        ]);
        RNVoipPushNotification.removeEventListener('register');
        AppLogger.info('registered token:', TokenManager.token);
      });
      RNVoipPushNotification.registerVoipToken();
    }
  };

  const onSignIn = async (value: Input) => {
    if (!value.userId || !value.accessToken) {
      Alert.alert('Sign in', 'Enter a user ID and an access token.');
      return;
    }

    try {
      const user = await authenticate(value);
      setCurrentUser(user);
    } catch (e) {
      Alert.alert('Failed to sign in', e instanceof Error ? e.message : String(e));
      return;
    }

    await registerToken();
  };

  return (
    <ScrollView
      contentContainerStyle={{ backgroundColor: 'white', flex: 1, paddingVertical: 12, paddingHorizontal: 16 }}
      keyboardShouldPersistTaps={'always'}
    >
      <SignInForm {...state} onChange={onChange} onSubmit={onSignIn} />
    </ScrollView>
  );
};

export default DirectCallSignInScreen;
