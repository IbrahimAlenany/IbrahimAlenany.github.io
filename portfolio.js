const endpoints = {
Auth:[["POST","/auth/signup","public"],["POST","/auth/login","public"],["POST","/auth/forgotPassword","public"],["POST","/auth/verifyPassResetCode","public"],["PUT","/auth/resetPassword","public"]],
Products:[["GET","/products","public"],["GET","/products/:id","public"],["POST","/products","admin, manager"],["PUT","/products/:id","admin, manager"],["DELETE","/products/:id","admin"]],
Cart:[["GET","/cart","user"],["POST","/cart","user"],["PUT","/cart/applyCoupon","user"],["PUT","/cart/:itemId","user"],["DELETE","/cart/:itemId","user"],["DELETE","/cart","user"]],
Orders:[["POST","/orders/:cartId","user"],["GET","/orders/checkout-session/:cartId","user"],["GET","/orders","all roles"],["PUT","/orders/:id/pay","admin, manager"],["PUT","/orders/:id/deliver","admin, manager"]]};
const tabs = document.querySelector("#tabs");
const api = document.querySelector("#api");
function showEndpoints(group) {
  const rows = endpoints[group].map(([method, path, role]) => {
    const row = document.createElement("div");
    row.className = "row";
    for (const [tag, value] of [["b", method], ["code", "/api/v1" + path], ["small", role]]) {
      const cell = document.createElement(tag);
      cell.textContent = value;
      row.append(cell);
    }
    return row;
  });
  api.replaceChildren(...rows);
  for (const button of tabs.children) button.setAttribute("aria-pressed", button.textContent === group);
}
for (const group of Object.keys(endpoints)) {
  const button = document.createElement("button");
  button.textContent = group;
  button.addEventListener("click", () => showEndpoints(group));
  tabs.append(button);
}
showEndpoints("Auth");

// Sweep circular rings along a trefoil. Depth sorting keeps the front strands opaque.
const ringCount = 120;
const sides = 22;
const tau = 2 * Math.PI;
function center(t) {
  return [Math.sin(t) + 2 * Math.sin(2*t), Math.cos(t) - 2*Math.cos(2*t), -Math.sin(3*t)];
}
function normalize(vector) {
  const length = Math.hypot(...vector);
  return vector.map(value => value / length);
}
function cross(a,b) {
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}
const points = [];
const faces = [];
for (let i=0; i<ringCount; i++) {
  const t = tau*i/ringCount;
  const origin = center(t);
  const tangent = normalize(center(t+.001).map((v,k) => v-origin[k]));
  const normal = normalize(cross(tangent,[0,0,1]));
  const binormal = cross(tangent,normal);
  for (let j=0; j<sides; j++) {
    const a = tau*j/sides;
    points.push(origin.map((v,k) => v + .53*(Math.cos(a)*normal[k] + Math.sin(a)*binormal[k])));
    const nextRing = (i+1)%ringCount;
    const nextSide = (j+1)%sides;
    faces.push([i*sides+j, nextRing*sides+j, nextRing*sides+nextSide, i*sides+nextSide]);
  }
}
function project(yaw,pitch) {
  const cy=Math.cos(yaw), sy=Math.sin(yaw), cx=Math.cos(pitch), sx=Math.sin(pitch);
  const projected = points.map(([x,y,z]) => {
    const u = x*cy+z*sy, v=z*cy-x*sy;
    const height=y*cx-v*sx;
    return [300+70*(u*.96-height*.28),244+70*(u*.28+height*.96),y*sx+v*cx];
  });
  return faces.map(indices => {
    const vertices = indices.map(index => projected[index]);
    const depth = vertices.reduce((sum,p) => sum+p[2],0)/4;
    const edge = (a,b) => [(b[0]-a[0])/70, (b[1]-a[1])/70, b[2]-a[2]];
    const normal = normalize(cross(edge(vertices[0],vertices[1]),edge(vertices[0],vertices[3])));
    const facing = normal[2] < 0 ? -1 : 1;
    const light = Math.round(142 + 52*facing*(-normal[0]*.45-normal[1]*.8+normal[2]*.3) + 8*depth);
    return {vertices, depth, color: 'rgb(251,'+light+','+(light-48)+')'};
  }).sort((a,b) => a.depth-b.depth);
}

const canvas = document.querySelector("#knot");
const ctx = canvas.getContext("2d");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
if (ctx) {
  let yaw = -.34, pitch = .52, start = null, wantedFrame = 0;
  const still = document.querySelector(".mesh");
  function draw() {
    wantedFrame = 0;
    const scale = Math.min(canvas.width/600, canvas.height/460);
    ctx.setTransform(scale,0,0,scale,(canvas.width-600*scale)/2,(canvas.height-460*scale)/2);
    ctx.clearRect(-600,-460,1800,1380);
    ctx.lineWidth = .74;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#bc3816";
    for (const {vertices,color} of project(yaw,pitch)) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(vertices[0][0],vertices[0][1]);
      for (let i=1; i<4; i++) ctx.lineTo(vertices[i][0],vertices[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    still.hidden = true;
  }
  function scheduleDraw() {
    if (!wantedFrame) wantedFrame = requestAnimationFrame(draw);
  }
  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio,2);
    canvas.width = Math.round(canvas.clientWidth*dpr);
    canvas.height = Math.round(canvas.clientHeight*dpr);
    scheduleDraw();
  }).observe(canvas);
  canvas.addEventListener("pointerdown", event => {
    canvas.setPointerCapture(event.pointerId);
    start = [event.clientX,event.clientY,yaw,pitch];
  });
  canvas.addEventListener("pointermove", event => {
    if (!start) return;
    yaw = start[2]+(event.clientX-start[0])*.009;
    pitch = start[3]+(event.clientY-start[1])*.009;
    scheduleDraw();
  });
  canvas.addEventListener("lostpointercapture", () => { start=null; });
  canvas.addEventListener("keydown", event => {
    const steps = {ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,-.13],ArrowDown:[0,.13]};
    if (!steps[event.key]) return;
    event.preventDefault();
    yaw += steps[event.key][0];
    pitch += steps[event.key][1];
    scheduleDraw();
  });
  const hint = document.querySelector("#rotate-hint");
  hint.textContent = "Drag to rotate";
  canvas.addEventListener("focus", () => { if(canvas.matches(":focus-visible")) hint.textContent="Arrow keys to rotate"; });
  canvas.addEventListener("blur", () => { hint.textContent="Drag to rotate"; });
}
if (!reducedMotion.matches && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.animate([{transform:"translateY(12px)",opacity:.65},{transform:"translateY(0)",opacity:1}],{duration:480,easing:"ease-out"});
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll(".featured,.other-work a,.about figure,.journey dl").forEach(el => observer.observe(el));
}
