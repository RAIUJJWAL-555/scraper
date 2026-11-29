// Ambient type definitions for Chrome Extension APIs

declare namespace chrome {
  namespace runtime {
    const id: string | undefined;
    const lastError: { message?: string } | undefined;
    function openOptionsPage(callback?: () => void): void;
    function getURL(path: string): string;
    function sendMessage<M = any, R = any>(
      message: M,
      responseCallback?: (response: R) => void
    ): void;
  }

  namespace tabs {
    function create(createProperties: { url?: string; active?: boolean }): Promise<any>;
  }

  namespace storage {
    interface StorageArea {
      get(keys?: string | string[] | Record<string, any> | null, callback?: (items: { [key: string]: any }) => void): void;
      set(items: { [key: string]: any }, callback?: () => void): void;
      remove(keys: string | string[], callback?: () => void): void;
      clear(callback?: () => void): void;
    }

    const local: StorageArea;
  }
}
