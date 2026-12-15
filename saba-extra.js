/* seller location button */
window.getLoc = function (b) {
  var f = b.closest("form"), n = document.getElementById("locNote");
  if (!navigator.geolocation) { if (n) n.textContent = "Location is not supported on this device."; return; }
  b.disabled = true; if (n) n.textContent = "Getting location...";
  navigator.geolocation.getCurrentPosition(function (p) {
    f.elements.lat.value = p.coords.latitude.toFixed(6);
    f.elements.lng.value = p.coords.longitude.toFixed(6);
    if (n) n.textContent = "Location saved with this post.";
    b.disabled = false;
  }, function () {
    if (n) n.textContent = "Could not get location. Allow location access and try again.";
    b.disabled = false;
  }, { enableHighAccuracy: true, timeout: 15000 });
};
