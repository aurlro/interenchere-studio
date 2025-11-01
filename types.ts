
export interface ProfitabilityResult {
  estimatedResalePrice: number;
  recommendedMaxBid: number;
  reasoning: string;
  sources: GroundingSource[];
}

export interface AuctionAnalysisResult {
  itemSummary: string;
  newPriceInfo: string;
  comparableSales: string;
  estimatedResalePrice: number;
  recommendedMaxBid: number;
  reasoning: string;
  sources: GroundingSource[];
}

export interface GroundingSource {
  web?: {
    uri: string;
    title: string;
  };
}

export interface ChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export interface WatchProject {
  id: number;
  name: string;
  keywords: string;
  location: string;
  category: string;
  created_at: string;
  user_id: string;
}

export interface MockLot {
  id: string;
  title: string;
  imageUrl: string;
  url: string;
  isMonitored: boolean;
  currentPrice?: number;
}

export interface AnalysisState {
  [lotId: string]: {
    isLoading: boolean;
    result: AuctionAnalysisResult | null;
    error: string | null;
  };
}

export interface UserSettings {
  desired_margin: number;
  average_shipping_cost: number;
  auction_fees: number;
  email_notifications_enabled: boolean;
}