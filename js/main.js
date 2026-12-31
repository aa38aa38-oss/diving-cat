'use strict';
/* 開機：畫好程式圖、載入美術，再進主選單 */
buildSprites(); buildShots(); loadArt(p => { $('lbar').style.transform = `scaleX(${p})`; }).then(() => { applyArt(); setStage(0); reset(); fit(); addEventListener('resize', fit); new ResizeObserver(fit).observe($('app')); title(); NET.ui(); requestAnimationFrame(frame); });
