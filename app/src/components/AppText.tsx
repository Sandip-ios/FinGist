import { forwardRef, type ComponentRef } from 'react';
import { Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';

/**
 * The phone's text size setting (iOS Larger Text / Android Font size) still makes text bigger, but only up to
 * this much: beyond it the full-screen cards can't fit the headline and summary (the summary got cut off,
 * and short labels like "Theme" broke in two).
 */
export const MAX_FONT_SCALE = 1.2;

export const Text = forwardRef<ComponentRef<typeof RNText>, TextProps>(function Text(props, ref) {
  return <RNText maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} ref={ref} />;
});

export const TextInput = forwardRef<ComponentRef<typeof RNTextInput>, TextInputProps>(function TextInput(props, ref) {
  return <RNTextInput maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} ref={ref} />;
});
