import React from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import {
  PODCAST_CHANNEL_NAME,
  PODCAST_PLAYLIST_TITLE,
  PODCAST_PLAYLIST_URL,
  PODCAST_VIDEOS,
  podcastThumbnailUrl,
  podcastVideoUrl,
  type PodcastVideo,
} from '../content/podcasts';

function openUrl(url: string) {
  void Linking.openURL(url).catch(() => undefined);
}

function VideoCard({ video }: { video: PodcastVideo }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => openUrl(podcastVideoUrl(video.videoId))}
      accessibilityRole="link"
      accessibilityLabel={`Watch ${video.title}`}
      style={({ pressed }) => [
        styles.videoCard,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          opacity: pressed ? 0.82 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <Image
        source={{ uri: podcastThumbnailUrl(video.videoId) }}
        style={styles.thumbnail}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <AppText variant="tiny" color={theme.colors.text} numberOfLines={2} style={styles.videoTitle}>
        {video.title}
      </AppText>
      <View style={styles.watchRow}>
        <Ionicons name="logo-youtube" size={13} color={theme.colors.danger} />
        <AppText variant="tiny" color={theme.colors.textMuted}>
          Watch on YouTube
        </AppText>
      </View>
    </Pressable>
  );
}

/**
 * Home-page podcast section. It links the full YouTube playlist and lists every
 * video currently in it, each opening on YouTube.
 */
export function PodcastPlaylist() {
  const theme = useTheme();
  const count = PODCAST_VIDEOS.length;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: theme.colors.dangerSoft }]}>
          <Ionicons name="logo-youtube" size={22} color={theme.colors.danger} />
        </View>
        <View style={styles.flex}>
          <View style={styles.badgeRow}>
            <Badge label="Podcast" tone="danger" />
            <Badge label={`${count} videos`} tone="neutral" />
          </View>
          <AppText variant="subheading" numberOfLines={2}>
            {PODCAST_PLAYLIST_TITLE}
          </AppText>
          <AppText variant="small" color={theme.colors.textMuted} numberOfLines={2}>
            {PODCAST_CHANNEL_NAME} · English podcasts for easy listening, speaking, and office conversation.
          </AppText>
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          label={`Play all ${count} videos`}
          icon="play"
          onPress={() => openUrl(PODCAST_PLAYLIST_URL)}
          style={styles.flex}
        />
        <Button
          label="Open on YouTube"
          variant="secondary"
          icon="open-outline"
          onPress={() => openUrl(PODCAST_PLAYLIST_URL)}
          style={styles.flex}
        />
      </View>

      <AppText variant="tiny" color={theme.colors.textSoft} style={styles.listHint}>
        All {count} videos in the playlist — scroll horizontally, or open the full playlist on YouTube.
      </AppText>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
      >
        {PODCAST_VIDEOS.map((video) => (
          <VideoCard key={video.videoId} video={video} />
        ))}
      </ScrollView>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 11, padding: 14 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  icon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 5 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  listHint: { marginTop: 2 },
  list: { gap: 9, paddingVertical: 4, paddingRight: 4 },
  videoCard: {
    width: 156,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 8,
    gap: 6,
  },
  thumbnail: { width: '100%', aspectRatio: 16 / 9, borderRadius: 9, backgroundColor: '#000000' },
  videoTitle: { lineHeight: 16 },
  watchRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
