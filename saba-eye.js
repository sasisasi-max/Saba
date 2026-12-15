/* show/hide password toggle on every password field */
(function () {
  function add(inp) {
    if (inp.dataset.eye) return; inp.dataset.eye = "1";
    var w = document.createElement("span");
    w.style.cssText = "position:relative;display:block;width:100%";
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    inp.style.paddingRight = "56px";
    var b = document.createElement("button");
    b.type = "button"; b.textContent = "Show"; b.setAttribute("aria-label", "Show password");
    b.style.cssText = "position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:none;color:#7a3a50;font:600 12px system-ui,Arial,sans-serif;cursor:pointer;padding:8px;margin:0;width:auto;min-height:0;height:auto;zoom:1";
    b.onclick = function () {
      var show = inp.type === "password";
      inp.type = show ? "text" : "password";
      b.textContent = show ? "Hide" : "Show";
      b.setAttribute("aria-label", show ? "Hide password" : "Show password");
      inp.focus();
    };
    w.appendChild(b);
  }
  function scan() { document.querySelectorAll('input[type="password"]').forEach(add); }
  scan();
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
