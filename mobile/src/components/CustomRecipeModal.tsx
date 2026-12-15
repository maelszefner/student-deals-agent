import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  generateCustomRecipe,
  getSavedGeminiKey,
  saveGeminiKey,
} from '@/services/customRecipes';
import { SnitchTheme, STICKER_CARD } from '@/theme';
import type { Deal, Recipe } from '@/types';

const QUICK_CRAVINGS = [
  'Japanese Teriyaki',
  'Mexican Bowl',
  'High-Protein',
  '15-Min Dorm',
  'Spicy Asian',
  'Mediterranean',
  'Vegan',
];

interface CustomRecipeModalProps {
  visible: boolean;
  deals: Deal[];
  currency: string;
  onCreated: (recipe: Recipe, mode: 'gemini' | 'instant') => void;
  onClose: () => void;
}

export function CustomRecipeModal({
  visible,
  deals,
  currency,
  onCreated,
  onClose,
}: CustomRecipeModalProps) {
  const insets = useSafeAreaInsets();
  const [prompt, setPrompt] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      getSavedGeminiKey().then(setGeminiKey).catch(() => {});
    }
  }, [visible]);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setErrorMsg('Pick a craving chip or type what you want to eat!');
      return;
    }

    setGenerating(true);
    setErrorMsg(null);
    try {
      await saveGeminiKey(geminiKey);
      const { recipe, mode } = await generateCustomRecipe(prompt, deals, currency, geminiKey);
      setPrompt('');
      onCreated(recipe, mode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate recipe.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              paddingTop: Math.max(insets.top, 20) + 8,
              paddingBottom: Math.max(insets.bottom, 20) + 12,
            },
          ]}>
          <View style={styles.topBar}>
            <View style={[styles.badge, STICKER_CARD]}>
              <Text style={styles.badgeText}>CUSTOM RECIPE LAB</Text>
            </View>
            <Pressable onPress={onClose} style={[styles.closeBtn, STICKER_CARD]} hitSlop={10}>
              <Ionicons name="close" size={20} color={SnitchTheme.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <Text style={styles.title}>WHAT ARE YOU CRAVING?</Text>
            <Text style={styles.subtitle}>
              Pick a style or type any idea—we build a cheap student recipe around this week’s active supermarket deals.
            </Text>

            {errorMsg ? (
              <View style={[styles.errorBox, STICKER_CARD]}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>QUICK INSPIRATION</Text>
            <View style={styles.chipsWrap}>
              {QUICK_CRAVINGS.map((craving) => {
                const active = prompt.toLowerCase() === craving.toLowerCase();
                return (
                  <Pressable
                    key={craving}
                    onPress={() => setPrompt(craving)}
                    style={[styles.chip, STICKER_CARD, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {craving.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>CUSTOM PROMPT</Text>
            <TextInput
              value={prompt}
              onChangeText={setPrompt}
              placeholder="e.g. Japanese inspired chicken rice, spicy pasta..."
              placeholderTextColor={SnitchTheme.dim}
              multiline
              style={[styles.promptInput, STICKER_CARD]}
            />

            <Pressable
              onPress={() => setShowKeyInput((prev) => !prev)}
              style={styles.keyToggle}>
              <Ionicons name="sparkles-outline" size={16} color={SnitchTheme.cyan} />
              <Text style={styles.keyToggleText}>
                {showKeyInput
                  ? 'Hide optional Gemini API key'
                  : 'Optional: Add Gemini API key for full AI chefs'}
              </Text>
            </Pressable>

            {showKeyInput ? (
              <TextInput
                value={geminiKey}
                onChangeText={setGeminiKey}
                placeholder="AIza... (stored locally on your device only)"
                placeholderTextColor={SnitchTheme.dim}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.keyInput, STICKER_CARD]}
              />
            ) : null}
          </ScrollView>

          <Pressable
            onPress={handleGenerate}
            disabled={generating}
            style={[styles.generateBtn, STICKER_CARD]}>
            {generating ? (
              <ActivityIndicator color={SnitchTheme.textDark} />
            ) : (
              <>
                <Ionicons name="flash" size={20} color={SnitchTheme.textDark} />
                <Text style={styles.generateBtnText}>GENERATE RECIPE FROM DEALS</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  sheet: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
    paddingHorizontal: 18,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badge: {
    backgroundColor: SnitchTheme.pink,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: SnitchTheme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.muted,
    marginBottom: 16,
  },
  errorBox: {
    backgroundColor: SnitchTheme.pink,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  label: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    color: SnitchTheme.muted,
    marginBottom: 8,
    marginTop: 10,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: SnitchTheme.lime,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.text,
  },
  chipTextActive: {
    color: SnitchTheme.textDark,
  },
  promptInput: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 12,
    padding: 14,
    minHeight: 96,
    fontSize: 15,
    fontWeight: '700',
    color: SnitchTheme.text,
    textAlignVertical: 'top',
  },
  keyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  keyToggleText: {
    fontSize: 12,
    fontWeight: '800',
    color: SnitchTheme.cyan,
  },
  keyInput: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.text,
    marginTop: 10,
  },
  generateBtn: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 14,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  generateBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.textDark,
    letterSpacing: 0.4,
  },
});
