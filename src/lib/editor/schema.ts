import { createSchema, type MediaResolver } from "@moraya/core";
import { invoke } from "@tauri-apps/api/core";

export const mediaResolver: MediaResolver = {
  async loadLocalImage(src) {
    try {
      return await invoke<string>("read_image", { src });
    } catch {
      return "";
    }
  },
  async loadLocalMedia() {
    return "";
  },
  async loadRemoteMedia() {
    return "";
  },
};
export const linkOpener = { open(_url: string) {} };
export const schema = createSchema({ mediaResolver, linkOpener });
