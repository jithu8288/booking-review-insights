export type PropertyId =
  | 'olympic-paddington'
  | 'potts-point'
  | 'central-sydney'
  | 'darling-harbour';

export interface PropertyMeta {
  id: PropertyId;
  name: string;
  url: string;
  bookingScore: number;
  bookingReviewCount: number;
}

export interface Review {
  id: string;
  propertyId: PropertyId;
  rating: number;
  date: string;
  reviewer: string;
  roomType: string;
  liked: string;
  disliked: string;
}

export interface ReviewDataset {
  source: 'sample' | 'collected';
  status: 'ok' | 'partial' | 'blocked';
  fetchedAt: string;
  warning: string;
  properties: PropertyMeta[];
  reviews: Review[];
}
