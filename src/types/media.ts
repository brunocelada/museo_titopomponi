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
      type: "audio";
      src: string;
      caption?: string;
      title?: string;
    }
  | {
      id: string;
      type: "document";
      src: string;
      caption?: string;
      title?: string;
      fileName?: string;
    };
