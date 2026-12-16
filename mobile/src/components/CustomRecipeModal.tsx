import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { generateCustomRecipe } from '@/services/customRecipes';
import { SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { Deal, Recipe } from '@/types';

const QUICK_CRAVINGS = [
  'Japanese Teriyaki',
  'Japanese Ramen',
  'Korean Spicy',
  'Mexican Bowl',
  'Italian Pasta',
  'High-Protein',
  '15-Min Dorm',
  'Indian Curry',
  'Vegan',
];

interface CustomRecipeModalProps {
  visible: boolean;
  deals: Deal[];
  variantCount: number;
  onCreated: (recipe: Recipe) => void;
  onClose: () => void;
}

export function CustomRecipeModal({
  visible,
  deals,
  variantCount,
  onCreated,
  onClose,
}: CustomRecipeModalProps) {
  const insets = useSafeAreaInsets();
  const [prompt, setPrompt] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = () => {
    try {
      setErrorMsg(null);
      const recipe = generateCustomRecipe(prompt, deals, variantCount);
      setPrompt('');
      onCreated(recipe);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not build recipe.');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              paddingTop: Math.max(insets.top, 20) + 8,
              paddingBottom: Math.max(insets.bottom, 20) + 12,
            },
          ]}>
          <View style={styles.topBar}>
            <View style={[styles.badge, STICKER_SM]}>
              <Text style={styles.badgeText}>Custom Recipe Lab</Text>
            </View>
            <Pressable onPress={onClose} style={[styles.closeBtn, STICKER_SM]} hitSlop={10}>
              <Ionicons name="close" size={20} color={SnitchTheme.ink} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <Text style={styles.title}>What are you</Text>
            <View style={styles.titlePill}>
              <Text style={styles.titleHighlight}>craving today?</Text>
            </View>
            <Text style={styles.subtitle}>
              Tap any cuisine or type your own idea—we instantly remix this week’s supermarket deals into a budget student meal. No API key needed.
            </Text>

            {errorMsg ? (
              <View style={[styles.errorBox, STICKER_SM]}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>PICK A VIBE</Text>
            <View style={styles.chipsWrap}>
              {QUICK_CRAVINGS.map((craving) => {
                const active = prompt.toLowerCase() === craving.toLowerCase();
                return (
                  <Pressable
                    key={craving}
                    onPress={() => setPrompt(craving)}
                    style={[styles.chip, STICKER_SM, active && styles.chipActive]}>
                    <Text style={styles.chipText}>{craving}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>OR TYPE YOUR OWN IDEA</Text>
            <TextInput
              value={prompt}
              onChangeText={setPrompt}
              placeholder="e.g. Japanese inspired chicken rice, spicy pasta..."
              placeholderTextColor={SnitchTheme.muted}
              multiline
              style={[styles.promptInput, STICKER_CARD]}
            />
          </ScrollView>

          <Pressable onPress={handleGenerate} style={[styles.generateBtn, STICKER_CARD]}>
            <Ionicons name="flash" size={20} color={SnitchTheme.ink} />
            <Text style={styles.generateBtnText}>Generate recipe from deals</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7,9,36,0.5)',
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
    backgroundColor: SnitchTheme.lavender,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  titlePill: {
    backgroundColor: SnitchTheme.lavender,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 14,
    marginTop: 4,
    marginBottom: 8,
  },
  titleHighlight: {
    fontSize: 28,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: SnitchTheme.muted,
    marginBottom: 16,
  },
  errorBox: {
    backgroundColor: SnitchTheme.pink,
    borderRadius: 20,
    padding: 14,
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
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipActive: {
    backgroundColor: SnitchTheme.lime,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  promptInput: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 24,
    padding: 16,
    minHeight: 104,
    fontSize: 15,
    fontWeight: '700',
    color: SnitchTheme.ink,
    textAlignVertical: 'top',
  },
  generateBtn: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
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
    color: SnitchTheme.ink,
  },
});
