/* Traditional clothing category picture */
(function () {
  var URL = "assets/traditional.jpg?v=1797414382";
  function paint() {
    document.querySelectorAll(".category").forEach(function (c) {
      if (!/traditional/i.test(c.outerHTML || "")) return;
      var im = c.querySelector("img");
      if (im) {
        if (im.getAttribute("src") !== URL) {
          im.removeAttribute("srcset"); im.src = URL;
          im.style.objectFit = "cover"; im.style.objectPosition = "50% 30%";
        }
      } else if ((c.style.backgroundImage || "").indexOf("assets/traditional.jpg") < 0) {
        c.style.setProperty("background-image", "url(" + URL + ")", "important");
        c.style.backgroundSize = "cover"; c.style.backgroundPosition = "50% 30%";
      }
    });
  }
  document.addEventListener("DOMContentLoaded", paint);
  setInterval(paint, 1000);
})();
