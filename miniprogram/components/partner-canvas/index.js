const spriteRenderer = require('../../utils/sprite-renderer');

Component({
  properties: {
    avatar: {
      type: Object,
      value: { cell: 1, shoulder: 1, arm: 1, waist: 1, leg: 1, height: 1 }
    },
    mood: {
      type: String,
      value: 'steady'
    },
    traitColor: {
      type: String,
      value: 'lime'
    },
    hasRing: {
      type: Boolean,
      value: false
    },
    pose: {
      type: String,
      value: 'idle'
    },
    width: {
      type: Number,
      value: 240
    },
    height: {
      type: Number,
      value: 250
    }
  },

  observers: {
    'avatar, width, height'() {
      this.draw();
    }
  },

  lifetimes: {
    ready() {
      this.initCanvas();
    }
  },

  methods: {
    initCanvas() {
      const query = this.createSelectorQuery();
      query.select('#partnerCanvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          if (!res || !res[0] || !res[0].node) return;
          const canvas = res[0].node;
          const ctx = canvas.getContext('2d');
          const dpr = wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : wx.getSystemInfoSync().pixelRatio || 2;
          this._canvas = canvas;
          this._ctx = ctx;
          this._dpr = dpr;
          this._logicalW = res[0].width || this.data.width;
          this._logicalH = res[0].height || this.data.height;
          canvas.width = Math.round(this._logicalW * dpr);
          canvas.height = Math.round(this._logicalH * dpr);

          const img = canvas.createImage();
          img.onload = () => {
            this._image = img;
            this.draw();
          };
          img.src = spriteRenderer.ASSET;
        });
    },

    draw() {
      if (!this._ctx || !this._image) return;
      const ctx = this._ctx;
      const dpr = this._dpr || 2;
      const w = this._logicalW || this.data.width;
      const h = this._logicalH || this.data.height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      spriteRenderer.paint(ctx, this._image, w, h, this.data.avatar || {});
    }
  }
});
