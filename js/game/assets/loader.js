export default class AssetLoader {
  constructor(manifest) {
    this.manifest = manifest || [];
  }

  async load(onProgress) {
    const total = this.manifest.length || 1;
    const assets = {};
    let loaded = 0;

    for (let i = 0; i < this.manifest.length; i += 1) {
      const asset = this.manifest[i];
      assets[asset.key] = await this.loadAsset(asset);
      loaded += 1;

      if (onProgress) {
        onProgress({
          progress: loaded / total,
          asset,
          loaded,
          total,
        });
      }
    }

    return assets;
  }

  loadAsset(asset) {
    if (asset.type === 'audio') {
      return this.loadAudio(asset);
    }

    return this.loadImage(asset);
  }

  loadImage(asset) {
    return new Promise((resolve, reject) => {
      const image = wx.createImage();

      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(asset.label + '加载失败'));
      image.src = asset.src;
    });
  }

  loadAudio(asset) {
    return new Promise((resolve) => {
      const audio = wx.createInnerAudioContext();
      let settled = false;

      const finish = () => {
        if (settled) {
          return;
        }

        settled = true;
        resolve(audio);
      };

      if (audio.onCanplay) {
        audio.onCanplay(finish);
      }

      if (audio.onError) {
        audio.onError(finish);
      }

      audio.src = asset.src;
      setTimeout(finish, 600);
    });
  }
}
