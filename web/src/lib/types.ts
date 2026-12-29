export type ProviderId = "youtube" | "spotify" | "itunes";
export type Playback = "EMBED_FULL" | "EMBED" | "PREVIEW";

export interface SongSource {
  provider: ProviderId;
  providerId: string;
  externalUrl?: string;
  previewUrl?: string;
  playback: Playback;
  official: boolean;
  artTrack?: boolean;
}

export interface Song {
  id: string;
  title: string;
  artists: string[];
  album?: string;
  albumId?: string;
  year?: number;
  artworkUrl?: string;
  durationMs?: number;
  genre?: string;
  sources: SongSource[];
  score?: number;
}

export interface Artist {
  name: string;
  imageUrl?: string;
  fans?: number;
}

export interface Album {
  id: string;
  title: string;
  artist?: string;
  year?: number;
  artworkUrl?: string;
  trackCount?: number;
}

export interface Category {
  slug: string;
  title: string;
  description: string;
  color: string;
}

export interface FeedSection {
  slug: string;
  title: string;
  layout: string;
  songs: Song[];
}

export interface HomeFeed {
  trending: Song[];
  charts: Song[];
  sections: FeedSection[];
  popularSingers: Artist[];
  recentAlbums: Album[];
  categories: Category[];
  decades: Category[];
}

export interface Facet {
  value: string;
  count: number;
}

export interface ProviderStatus {
  provider: ProviderId;
  status: "OK" | "ERROR" | "TIMEOUT" | "DISABLED";
  count: number;
  tookMs: number;
}

export interface SearchResponse {
  query: string;
  page: number;
  size: number;
  total: number;
  hasMore: boolean;
  results: Song[];
  facets: { singers: Facet[]; movies: Facet[]; years: Facet[]; providers: Facet[] };
  providers: ProviderStatus[];
}

export interface Suggestion {
  type: "song" | "artist" | "album";
  text: string;
  subtitle?: string;
  imageUrl?: string;
}

export interface Credits {
  composers: string[];
  lyricists: string[];
  source?: string;
}

export interface SongDetails {
  song: Song;
  related: Song[];
  albumTracks: Song[];
  relatedAlbums: Album[];
  artist: Artist;
}

export interface ArtistProfile {
  artist: Artist;
  topSongs: Song[];
  albums: Album[];
  similar: Artist[];
}

export interface AlbumDetails {
  album: Album;
  tracks: Song[];
  externalUrl?: string;
}

export interface CategoryFeed {
  category: Category;
  songs: Song[];
}

export interface Playlist {
  id: string;
  name: string;
  createdAt: number;
  songs: Song[];
}

export interface SearchFilters {
  singer?: string;
  movie?: string;
  year?: string;
  provider?: string;
}
