export type MediaType = "image" | "video" | "audio" | "document";

export type MediaAsset =
  | {
      id: string;
      type: "image";
      src: string;
      alt: string;
      caption?: string;
    }
  | {
      id: string;
      type: "video";
      src: string;
      poster?: string;
      caption?: string;
    }
  | {
      id: string;
      type: "audio" | "document";
      src: string;
      caption?: string;
    };
