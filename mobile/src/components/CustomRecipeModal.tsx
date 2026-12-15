import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { generateCustomRecipe } from '@/services/customRecipes';
import { SnitchTheme, STICKER_CARD } from '@/theme';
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
              Tap any cuisine or type your own idea—we instantly remix this week’s supermarket deals into a budget student recipe. No API key needed!
            </Text>

            {errorMsg ? (
              <View style={[styles.errorBox, STICKER_CARD]}>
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
                    style={[styles.chip, STICKER_CARD, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {craving.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>OR TYPE YOUR OWN IDEA</Text>
            <TextInput
              value={prompt}
              onChangeText={setPrompt}
              placeholder="e.g. Japanese inspired chicken rice, spicy pasta..."
              placeholderTextColor={SnitchTheme.dim}
              multiline
              style={[styles.promptInput, STICKER_CARD]}
            />
          </ScrollView>

          <Pressable onPress={handleGenerate} style={[styles.generateBtn, STICKER_CARD]}>
            <Ionicons name="flash" size={20} color={SnitchTheme.textDark} />
            <Text style={styles.generateBtnText}>GENERATE RECIPE FROM DEALS</Text>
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
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 999,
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
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.text,
  },
  chipTextActive: {
    color: SnitchTheme.textDark,
  },
  promptInput: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 22,
    padding: 16,
    minHeight: 100,
    fontSize: 15,
    fontWeight: '700',
    color: SnitchTheme.text,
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
    color: SnitchTheme.textDark,
    letterSpacing: 0.4,
  },
});
