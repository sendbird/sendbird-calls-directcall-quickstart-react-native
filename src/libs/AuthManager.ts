import { AppLogger } from '../utils/logger';
import { SimpleStorage, createStorage } from './createStorage';

interface Credential {
  userId: string;
}
class AuthManager {
  private _storage: SimpleStorage<Credential> = createStorage('calls@authManager');
  private _credential: Credential | null = null;

  // Removes the access token saved by earlier versions of this sample. If it fails, it runs again the next time the app starts.
  // It starts when this file is loaded, so it also runs when a push message starts the app without a screen.
  readonly ready: Promise<void> = this.removeSavedAccessToken();

  private async removeSavedAccessToken() {
    try {
      const cred = await this._storage.get();
      if (cred && 'accessToken' in cred) {
        await this._storage.update({ userId: cred.userId });
      }
    } catch (e) {
      AppLogger.warn('Failed to remove the saved access token:', e);
    }
  }
  async getSavedCredential() {
    await this.ready;
    return this._credential ?? this._storage.get();
  }
  isAuthenticated() {
    return Boolean(this._credential);
  }
  // Only the user ID is saved. Don't store the access token on the device.
  async authenticate({ userId }: Credential) {
    this._credential = { userId };
    await this.ready;
    return this._storage.update(this._credential);
  }
  async deAuthenticate() {
    this._credential = null;
    await this.ready;
    return this._storage.update(this._credential);
  }
}

export default new AuthManager();
