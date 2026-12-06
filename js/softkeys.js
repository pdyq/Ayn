(function (global) {
  "use strict";

  class KaiTubeSoftkeys {
    constructor() {
      this.elLeft = document.getElementById("left");
      this.elCenter = document.getElementById("center");
      this.elRight = document.getElementById("right");
    }

    set(left, center, right) {
      if (this.elLeft) this.elLeft.innerText = left;
      if (this.elCenter) this.elCenter.innerText = center;
      if (this.elRight) this.elRight.innerText = right;
    }

    setLeft(left) {
      if (this.elLeft) this.elLeft.innerText = left;
    }

    get() {
      return {
        left: this.elLeft ? this.elLeft.innerText : "",
        center: this.elCenter ? this.elCenter.innerText : "",
        right: this.elRight ? this.elRight.innerText : ""
      };
    }
  }

  global.KaiTubeSoftkeys = KaiTubeSoftkeys;
})(window);
