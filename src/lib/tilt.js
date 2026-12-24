/** Turns the 3D sheet inside an element toward the mouse. Spread on the element. */
export const tilt = {
  onPointerMove(e) {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--tx", ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
    e.currentTarget.style.setProperty("--ty", ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
  },
  onPointerLeave(e) {
    e.currentTarget.style.removeProperty("--tx");
    e.currentTarget.style.removeProperty("--ty");
  },
};
