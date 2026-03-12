import { GeminiKeyring } from "./geminiKeyring.js";

export class DmAgent {
  constructor({
    model = "gemini-1.5-pro",
    keyring = new GeminiKeyring(),
  } = {}) {
    this.model = model;
    this.keyring = keyring;
  }

  async generateNextBeat({ context, playerSignals }) {
    const key = this.keyring.getKey();
    try {
      // Placeholder: wire to Gemini API client in later phase.
      return {
        summary: "A quiet change in the wind hints at a hidden path.",
        nextObjective: "Investigate the grove to the north.",
        encounters: [],
      };
    } catch (err) {
      this.keyring.reportFailure(key, err);
      throw err;
    }
  }
}
