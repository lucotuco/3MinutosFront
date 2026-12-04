import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { ActivityIndicator, AppState, View, Text, Image } from "react-native";
import appLogo from "../assets/images/icon.png";
import { PostHogProvider } from 'posthog-react-native';
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { UserProvider, useUser } from "@/context/UserContext";

const posthogConfig = {
  apiKey: 'phc_rFLiHw6vNbAieGD3ho9N7BJrYAdxtogEYngMRJjfPqKw',
  host: 'https://app.posthog.com',
};
SplashScreen.preventAutoHideAsync();

// React Query no sabe solo cuándo la app vuelve al frente en React Native: sin esto, al retomar la app desde segundo
// plano se seguía viendo el digest de la última vez que se abrió en frío (y la encuesta semanal nunca se volvía a
// evaluar). Con esto, al volver al frente se refrescan las consultas vencidas (el digest vence a los 5 minutos).
focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener("change", (state) => handleFocus(state === "active"));
  return () => subscription.remove();
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      gcTime: 5 * 60_000,
    },
    mutations: {
      retry: 0,
    },
  },
});

function RootLayoutNav() {
  const { isLoading } = useUser();
  const [forceDelay, setForceDelay] = React.useState(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setForceDelay(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);
  if (isLoading || forceDelay) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#05070B",
          gap: 24,
        }}
      >
        <Image
          source={appLogo}
          style={{
            width: 96,
            height: 96,
            borderRadius: 24,
          }}
          resizeMode="contain"
        />

        <Text
          style={{
            fontSize: 22,
            fontWeight: "600",
            fontFamily: "Inter_600SemiBold",
            color: "#9AA4BF",
            textAlign: "center",
            paddingHorizontal: 40,
            lineHeight: 22,
          }}
        >
          3 noticias en 3 minutos.
        </Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <PostHogProvider apiKey={posthogConfig.apiKey} options={{ host: posthogConfig.host }}>
              <UserProvider>
                <RootLayoutNav />
              </UserProvider>
            </PostHogProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}