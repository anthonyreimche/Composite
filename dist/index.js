//#region src/params.ts
var e = "composite", t = `${e}.layer`, n = `${e}.panel`, r = `${e}.use`, i = "overlay", a = "this-photo", o = "place", s = "placement", c = "sourceName", l = (e) => `${t}.${e}`, u = {
	overlay: l(i),
	place: l(s),
	name: l(c),
	opacity: l("opacity"),
	mode: l("mode")
}, d = {
	x: .5,
	y: .5,
	scale: 100,
	angle: 0
}, f = {
	centre: {
		min: -.5,
		max: 1.5
	},
	scale: {
		min: 1,
		max: 400,
		step: 1
	},
	angle: {
		min: -180,
		max: 180,
		step: .1
	},
	opacity: {
		min: 0,
		max: 100,
		step: 1
	}
}, p = /^[A-Za-z0-9_-]{1,64}$/, m = (e) => typeof e == "number" && Number.isFinite(e), h = (e, t, n) => Math.min(n, Math.max(t, e)), g = (e, t, n) => m(e) ? h(e, t.min, t.max) : n;
function _(e) {
	let t = e?.[u.overlay];
	return typeof t == "string" && p.test(t) ? t : null;
}
function v(e) {
	let t = e?.[u.name];
	return typeof t == "string" && t.length > 0 ? t : null;
}
function y(e) {
	let t = e?.[u.place], n = typeof t == "object" && t ? t : {};
	return {
		x: g(n.x, f.centre, d.x),
		y: g(n.y, f.centre, d.y),
		scale: g(n.scale, f.scale, d.scale),
		angle: g(n.angle, f.angle, d.angle)
	};
}
function b(e) {
	return g(e?.[u.opacity], f.opacity, 0);
}
function x(e) {
	let t = e?.[u.mode];
	return Number.isInteger(t) && t >= 0 && t < 16 ? t : 0;
}
function S(e, t, n) {
	let r = {
		[u.overlay]: t,
		[u.name]: n
	};
	return b(e) < .5 && (r[u.opacity] = 100), r;
}
function C() {
	return Object.fromEntries(Object.values(u).map((e) => [e, void 0]));
}
//#endregion
//#region src/placement.ts
var w = Math.PI / 180, T = (e) => Math.round(e * 100) / 100, E = (e) => ((e + 180) % 360 + 360) % 360 - 180;
function ee(e, t) {
	let { region: n, inverse: r, forward: i } = e;
	return {
		region: n,
		inverse: r,
		forward: i,
		photoAspect: t,
		aspect: n.width * t / n.height
	};
}
function D(e, t) {
	let n = e[6] * t.x + e[7] * t.y + e[8];
	return {
		x: (e[0] * t.x + e[1] * t.y + e[2]) / n,
		y: (e[3] * t.x + e[4] * t.y + e[5]) / n
	};
}
function O(e, t, n) {
	let r = [
		e[0] * t.x + e[1] * t.y + e[2],
		e[3] * t.x + e[4] * t.y + e[5],
		e[6] * t.x + e[7] * t.y + e[8]
	], i = (t) => ((e[t * 3] * r[2] - r[t] * e[6]) * n.x + (e[t * 3 + 1] * r[2] - r[t] * e[7]) * n.y) / (r[2] * r[2]);
	return {
		x: i(0),
		y: i(1)
	};
}
var k = (e, t) => ({
	x: e.region.x + t.x * e.region.width,
	y: e.region.y + t.y * e.region.height
});
function te(e, t) {
	let n = D(e.forward, t);
	return {
		x: (n.x - e.region.x) / e.region.width,
		y: (n.y - e.region.y) / e.region.height
	};
}
function A(e, t) {
	let n = k(t, e), r = D(t.inverse, n), i = t.photoAspect, a = t.region.height, o = O(t.inverse, n, {
		x: a / i,
		y: 0
	}), s = O(t.inverse, n, {
		x: 0,
		y: a
	}), c = {
		x: o.x * i,
		y: o.y
	}, l = {
		x: s.x * i,
		y: s.y
	}, u = Math.sqrt(Math.abs(c.x * l.y - c.y * l.x));
	return {
		x: r.x,
		y: r.y,
		scale: u * e.scale / 100,
		angle: E(e.angle + Math.atan2(c.y, c.x) / w),
		frameAspect: t.aspect
	};
}
function j(e, t) {
	return Math.min(1, e / t);
}
function M(e, t) {
	let n = j(e.frameAspect, t) * e.scale;
	return {
		w: n * t,
		h: n
	};
}
function ne(e, t, n) {
	let r = e.angle * w, i = Math.cos(r) * n.x - Math.sin(r) * n.y, a = Math.sin(r) * n.x + Math.cos(r) * n.y;
	return {
		x: e.x + i / t,
		y: e.y + a
	};
}
function re(e, t, n) {
	let { w: r, h: i } = M(e, n);
	return [
		{
			x: -r / 2,
			y: -i / 2
		},
		{
			x: r / 2,
			y: -i / 2
		},
		{
			x: r / 2,
			y: i / 2
		},
		{
			x: -r / 2,
			y: i / 2
		}
	].map((n) => ne(e, t, n));
}
function ie(e, t, n, r) {
	let { h: i } = M(e, n);
	return ne(e, t, {
		x: 0,
		y: -i / 2 - r
	});
}
var N = (e, t, n) => ({
	x: (t.x - e.x) * n,
	y: t.y - e.y
});
function ae(e, t, n, r, i) {
	let a = N(t, n, i), o = N(t, r, i), s = Math.hypot(a.x, a.y);
	if (s <= 0) return e.scale;
	let c = e.scale * Math.hypot(o.x, o.y) / s;
	return T(Math.min(f.scale.max, Math.max(f.scale.min, c)));
}
function oe(e, t, n, r, i) {
	let a = N(t, n, i), o = N(t, r, i), s = (Math.atan2(o.y, o.x) - Math.atan2(a.y, a.x)) / w;
	return T(E(e.angle + s));
}
var P = 1024;
function se(e, t) {
	let n = (e) => {
		let t = Math.floor(e * P) / P;
		return [t, (e - t) * P];
	};
	return new Float32Array([
		...n(e.x),
		...n(e.y),
		e.scale,
		e.angle / 360,
		t,
		ce,
		e.frameAspect,
		0,
		0,
		0
	]);
}
var ce = .5, le = [
	255,
	0,
	0,
	128
], ue = [
	0,
	255,
	0,
	128
];
function de(e, t) {
	return 4 * e * (t + 1);
}
function fe(e) {
	let { width: t, height: n } = e, r = new Uint8Array(4 * t * (n + 1));
	for (let e = 0; e < t; e++) r.set(le, 4 * e);
	r.set(e.data.subarray(0, 4 * t * n), 4 * t);
	for (let e = 0; e < t * n; e++) r[4 * (t + e) + 3] = 255;
	return {
		data: r,
		width: t,
		height: n + 1,
		format: "rgba8",
		version: 1
	};
}
function pe() {
	return {
		data: new Uint8Array(ue),
		width: 1,
		height: 1,
		format: "rgba8",
		version: 1
	};
}
function me(e, t, n) {
	return {
		data: se(e, t),
		width: 3,
		height: 1,
		format: "rgba16f",
		version: n
	};
}
//#endregion
//#region src/controller.ts
var he = 6144, ge = 67108864;
function _e(e) {
	let t = Math.max(e, 1 / e), n = Math.min(he, Math.floor(Math.sqrt(ge / 4 * t)));
	for (; n > 1 && de(n, Math.ceil(n / t)) > 67108864;) n--;
	return n;
}
var ve = { export: !1 }, ye = 1.5, be = 32, xe = (e) => e.length < 2 ? e.join("") : `${e.slice(0, -1).join(", ")} and ${e.at(-1)}`, F = "Composite", Se = "This photo", Ce = (e, t) => e.replace(/\{(\w+)\}/g, (e, n) => t[n] ?? e), I = class extends Error {
	key;
	values;
	through;
	constructor(e, t = {}, n = []) {
		super(Ce(e, n.length > 0 ? {
			...t,
			photos: xe([...n])
		} : t)), this.key = e, this.values = t, this.through = n;
	}
}, we = class {
	host;
	failures = /* @__PURE__ */ new Set();
	rendering = /* @__PURE__ */ new Map();
	goneNames = /* @__PURE__ */ new Map();
	drawnAspects = /* @__PURE__ */ new Map();
	listeners = /* @__PURE__ */ new Set();
	shown = null;
	version = 0;
	constructor(e) {
		this.host = e;
	}
	onChange(e) {
		return this.listeners.add(e), () => this.listeners.delete(e);
	}
	setFailed(e, t) {
		this.failures.has(e) !== t && (t ? this.failures.add(e) : this.failures.delete(e), this.changed());
	}
	changed() {
		for (let e of this.listeners) e();
	}
	failed(e) {
		return this.failures.has(e);
	}
	drawing(e) {
		return (this.rendering.get(e) ?? 0) > 0;
	}
	setRendering(e, t) {
		let n = (this.rendering.get(e) ?? 0) + t;
		n > 0 ? this.rendering.set(e, n) : this.rendering.delete(e), this.changed();
	}
	provideOverlay = async (e, t, n = {}, r = ve) => {
		if (e === "this-photo") return pe();
		if (!this.host.photo(e) || t.aborted) return null;
		let i = !r.export;
		i && this.setRendering(e, 1);
		try {
			let n = await this.host.look(e).catch(() => null);
			if (!n || t.aborted) return null;
			let i = _e(this.frameFor(e, n.params).aspect), a = r.export ? i : Math.min(i, this.host.viewEdge()), o = await this.host.renderFrame(e, n.params, {
				...n.paramBag,
				...C()
			}, a), s = o && de(o.width, o.height) <= 67108864 ? o : null;
			if (this.setFailed(e, s === null), !s) return null;
			let c = s.width / s.height;
			return this.drawnAspects.get(e) !== c && (this.drawnAspects.set(e, c), this.changed()), fe(s);
		} finally {
			i && this.setRendering(e, -1);
		}
	};
	overlayAspect(e) {
		let t = this.drawnAspects.get(e);
		if (t) return t;
		let n = this.host.photo(e);
		return n && n.width > 0 && n.height > 0 ? n.width / n.height : null;
	}
	aspectOf(e) {
		if (e === this.host.openPhotoId()) {
			let e = this.host.openAspect();
			if (e && e > 0) return e;
		}
		let t = this.host.photo(e);
		return t && t.width > 0 && t.height > 0 ? t.width / t.height : ye;
	}
	frameFor(e, t) {
		let n = this.aspectOf(e);
		return ee(this.host.geometry(t, n), n);
	}
	openFrame() {
		let e = this.host.openPhotoId();
		return e ? this.frameFor(e, this.host.openParams()) : null;
	}
	providePlace = async (e, t, n) => {
		if (!this.host.photo(e) || _(n) === null) return null;
		let r = e === this.host.openPhotoId() ? this.host.openParams() : (await this.host.look(e).catch(() => null))?.params;
		if (!r || t.aborted) return null;
		let i = this.frameFor(e, r);
		return me(A(y(n), i), i.photoAspect, 1);
	};
	syncOpen() {
		let e = this.host.openPhotoId();
		this.shown && this.shown.photoId !== e && this.clearShown();
		let t = this.openFrame();
		if (!e || !t) return;
		let n = this.host.openBag();
		if (_(n) === null) {
			this.clearShown();
			return;
		}
		let r = A(y(n), t), i = `${r.x}|${r.y}|${r.scale}|${r.angle}|${r.frameAspect}|${t.photoAspect}`;
		(this.shown?.photoId !== e || this.shown.sig !== i) && (this.shown = {
			photoId: e,
			sig: i
		}, this.host.setPlaceTexture(e, me(r, t.photoAspect, ++this.version)));
	}
	clearShown() {
		this.shown &&= (this.host.setPlaceTexture(this.shown.photoId, null), null);
	}
	async refusal(e) {
		let t = this.host.openPhotoId();
		if (!t) return new I("Open a photo in Develop first.");
		if (e === t || e === "this-photo") return null;
		let n = this.host.photo(e);
		if (!n) return new I("That photo isn't in the catalogue any more.");
		let r = [], i = /* @__PURE__ */ new Set([e]), a = e;
		for (let e = 0; e < be; e++) {
			let e = await this.host.look(a).catch(() => null), o = e ? _(e.paramBag) : null;
			if (o === t) {
				let e = this.host.nameOf(n);
				return r.length > 0 ? new I("{name} already has this photo laid over it, through {photos}: take that off first, or a photo would be drawn inside itself.", { name: e }, r) : new I("{name} already has this photo laid over it: take that off first, or a photo would be drawn inside itself.", { name: e });
			}
			let s = o === null ? void 0 : this.host.photo(o);
			if (o === null || !s || i.has(o)) return null;
			i.add(o), r.push(this.host.nameOf(s)), a = o;
		}
		return null;
	}
	async choose(e) {
		let t = await this.refusal(e);
		if (t) throw t;
		if (e === "this-photo" || e === this.host.openPhotoId()) {
			this.host.setBag(S(this.host.openBag(), a)), await this.host.commit(`${F}: choose photo`, Se);
			return;
		}
		let n = this.host.photo(e);
		n && (this.host.setBag(S(this.host.openBag(), e, this.host.nameOf(n))), await this.host.commit(`${F}: choose photo`, this.host.nameOf(n)));
	}
	async remove() {
		this.host.setBag(C()), await this.host.commit(`${F}: remove`, "Overlay removed");
	}
	noteRemoved(e) {
		for (let t of e) this.goneNames.set(t.id, this.host.nameOf(t));
	}
	status(e) {
		let t = _(e);
		if (t === null) return { kind: "none" };
		if (t === "this-photo") return { kind: "own" };
		let n = this.host.photo(t);
		return n ? {
			kind: this.failures.has(t) ? "failed" : "ready",
			id: t,
			name: this.host.nameOf(n)
		} : {
			kind: "missing",
			id: t,
			name: this.goneNames.get(t) ?? v(e) ?? t
		};
	}
	dispose() {
		this.clearShown(), this.listeners.clear(), this.failures.clear(), this.drawnAspects.clear(), this.rendering.clear(), this.goneNames.clear();
	}
}, L, R;
function Te(e) {
	R = e, L = e.react;
}
//#endregion
//#region src/store.ts
var z = null, B = null;
function Ee(e) {
	B = e, z = R.stores.create()((e) => ({
		panels: 0,
		tick: 0,
		panelShown: (t) => e((e) => ({ panels: Math.max(0, e.panels + (t ? 1 : -1)) })),
		bump: () => e((e) => ({ tick: e.tick + 1 }))
	}));
}
function De() {
	B = null, z = null;
}
function V() {
	if (!z) throw Error("Composite's store is used before activate()");
	return z;
}
function H() {
	if (!B) throw Error("Composite is used before activate()");
	return B;
}
//#endregion
//#region src/edit.ts
var U = () => R.stores.useDevelopStore.getState();
function W() {
	return y(U().paramBag);
}
function G(e) {
	U().setDynParams({ [u.place]: {
		...W(),
		...e
	} });
}
function Oe(e) {
	U().setDynParams(e);
}
function K(e, t) {
	U().commitEdit(`${F}: ${e}`, { detail: t });
}
function q(e) {
	let t = W();
	if (e === "move") return `Centre ${Math.round(t.x * 100)}%, ${Math.round(t.y * 100)}%`;
	if (e === "size") return `Size ${t.scale}`;
	if (e === "rotate") return `Rotation ${t.angle}`;
}
function ke(e) {
	let { key: t, values: n, through: r } = e;
	if (r.length === 0) return R.i18n.t(t, n);
	let i = new Intl.ListFormat(R.i18n.language(), { type: "conjunction" }).format(r);
	return R.i18n.t(t, {
		...n,
		photos: i
	});
}
async function Ae(e) {
	await H().choose(e).catch((e) => {
		R.ui.notify({
			message: e instanceof I ? ke(e) : e instanceof Error ? e.message : String(e),
			tone: "warning"
		});
	});
}
//#endregion
//#region src/Handles.tsx
var je = 24, Me = [
	"crop-resize-nwse",
	"crop-resize-nesw",
	"crop-resize-nwse",
	"crop-resize-nesw"
], Ne = {
	move: "move",
	size: "size",
	rotate: "rotate"
}, Pe = (e) => Math.min(f.centre.max, Math.max(f.centre.min, e)), Fe = {
	overlay: Ie,
	zoomable: !0
};
function Ie() {
	let e = R.develop.useDevelopOverlay(), t = R.i18n.useT(), n = R.stores.useDevelopStore((e) => e.paramBag), r = R.stores.useDevelopStore((e) => e.photoId);
	R.stores.useDevelopStore((e) => e.params);
	let i = L.useRef(null), a = L.useRef(null), [, o] = L.useState(0), s = () => {
		let e = a.current;
		e && (a.current = null, o((e) => e + 1), e.label && K(e.label, q(e.label)));
	};
	L.useEffect(() => s, [r]), L.useEffect(() => () => s(), []);
	let { toScreen: c, toImage: l, radiusToImage: u } = e, d = _(n), f = H().openFrame();
	if (!c || !l || !u || !r || !d || d === "this-photo" || !f) return null;
	let p = H().overlayAspect(d) ?? 1, m = W(), h = (e) => {
		if (!i.current) return null;
		let t = R.develop.framePoint(i.current, e.clientX, e.clientY);
		return te(f, l(t.x, t.y));
	}, g = (e) => (t) => {
		if (t.button !== 0) return;
		let n = h(t);
		n && (t.preventDefault(), t.stopPropagation(), t.currentTarget.setPointerCapture(t.pointerId), a.current = {
			kind: e,
			pointerId: t.pointerId,
			start: n,
			place: W(),
			label: null
		}, o((e) => e + 1));
	}, v = (e) => {
		let t = a.current;
		if (!t || t.pointerId !== e.pointerId || e.buttons === 0) return;
		let n = h(e);
		if (!n || t.label === null && n.x === t.start.x && n.y === t.start.y) return;
		let r = {
			x: t.place.x,
			y: t.place.y
		};
		t.kind === "move" ? G({
			x: Pe(t.place.x + n.x - t.start.x),
			y: Pe(t.place.y + n.y - t.start.y)
		}) : t.kind === "size" ? G({ scale: ae(t.place, r, t.start, n, f.aspect) }) : G({ angle: oe(t.place, r, t.start, n, f.aspect) }), t.label = Ne[t.kind];
	}, y = (e) => {
		let t = a.current;
		t && t.pointerId === e.pointerId && (e.currentTarget.hasPointerCapture(e.pointerId) && e.currentTarget.releasePointerCapture(e.pointerId), s());
	}, b = {
		onPointerMove: v,
		onPointerUp: y,
		onPointerCancel: y,
		onLostPointerCapture: y
	}, x = a.current, S = A(m, f), [C, w, T, E] = re(S, f.photoAspect, p).map((e) => c(e.x, e.y)), ee = {
		x: (C.x + w.x) / 2,
		y: (C.y + w.y) / 2
	}, D = ie(S, f.photoAspect, p, u(je)), O = c(D.x, D.y), { HandleDot: k, HandleLine: j } = R.develop, M = [
		C,
		w,
		T,
		E
	];
	return /* @__PURE__ */ L.createElement("div", {
		ref: i,
		style: {
			position: "absolute",
			inset: 0,
			overflow: "hidden"
		}
	}, /* @__PURE__ */ L.createElement("div", {
		"data-cm-surface": "",
		style: {
			position: "absolute",
			inset: 0,
			cursor: R.cursors.resolve("crop-move"),
			touchAction: "none"
		},
		onPointerDown: g("move"),
		...b
	}), /* @__PURE__ */ L.createElement("svg", {
		width: "100%",
		height: "100%",
		style: {
			position: "absolute",
			inset: 0,
			overflow: "visible",
			pointerEvents: "none"
		}
	}, M.map((e, t) => /* @__PURE__ */ L.createElement(j, {
		key: `edge${t}`,
		from: e,
		to: M[(t + 1) % 4],
		hot: x?.kind === "move"
	})), /* @__PURE__ */ L.createElement(j, {
		from: ee,
		to: O,
		hot: x?.kind === "rotate"
	}), M.map((e, n) => /* @__PURE__ */ L.createElement(k, {
		key: `corner${n}`,
		"data-cm-corner": n,
		at: e,
		cursor: Me[n],
		hot: x?.kind === "size",
		title: t("Drag to size the photo laid over this one"),
		onPointerDown: g("size"),
		...b
	})), /* @__PURE__ */ L.createElement(k, {
		"data-cm-rotate": "",
		at: O,
		cursor: "crop-rotate",
		hot: x?.kind === "rotate",
		title: t("Drag to turn the photo laid over this one"),
		onPointerDown: g("rotate"),
		...b
	})));
}
//#endregion
//#region src/Panel.tsx
var J = {
	mode: "How the other photo's colours mix with this one's: Screen or Lighten for a double exposure, Overlay or Soft Light for a texture, Normal for a watermark",
	opacity: "How strongly the other photo shows over this one",
	maskOpacity: "How strongly the other photo shows inside this mask. Choose the photo in the Composite panel; set its opacity there to 0 to show it only in masks",
	size: "The other photo's size, in percent of the largest that fits inside this one as it is cropped. Drag a corner on the photo to change it there",
	rotation: "Turns the other photo, in degrees clockwise on this one as it is cropped. Drag the knob above it on the photo to turn it there",
	remove: "Take the other photo off this one",
	ownMode: "How the photo mixes with itself: Multiply to darken it, Screen to lighten it, Soft Light for more contrast. Normal leaves it as it is",
	ownOpacity: "How strongly the blend with itself shows",
	ownRemove: "Stop blending this photo with itself"
};
function Le(e, t) {
	switch (e.kind) {
		case "none": return t("Choose a photo to lay over this one, from the photos the Library grid shows, or This photo to blend it with itself. You can also right-click a photo in the grid and choose Composite onto the open photo");
		case "own": return t("This photo, blended with itself. Choose another photo to swap it");
		case "ready": return t("{name}, drawn with its own edit. Choose another photo to swap it", { name: e.name });
		case "failed": return t("{name} couldn't be drawn, so nothing is drawn: its original may be offline or unreadable, or its frame too large to hold", { name: e.name });
		case "missing": return t("{name} isn't in the catalogue any more, so nothing is drawn. Choose another photo, or Remove", { name: e.name });
	}
}
var Y = (e, t) => Number((Math.round(e / t) * t).toFixed((String(t).split(".")[1] ?? "").length)), X = (e, t) => Math.min(t.max, Math.max(t.min, e));
function Re({ bag: e, set: t, done: n, opacityTip: r }) {
	let { Slider: i } = R.components, { Select: o } = R.ui, s = R.i18n.useT(), c = R.stores.useDevelopStore((e) => _(e.paramBag) === a), l = R.develop.blendModes.map((e, t) => ({
		value: String(t),
		label: s(e.label)
	}));
	return /* @__PURE__ */ L.createElement(L.Fragment, null, /* @__PURE__ */ L.createElement(o, {
		value: String(x(e)),
		options: l,
		ariaLabel: s("Blend mode"),
		title: s(c ? J.ownMode : J.mode),
		onChange: (e) => {
			t({ [u.mode]: Number(e) }), n("blend mode");
		}
	}), /* @__PURE__ */ L.createElement(i, {
		label: s("Opacity"),
		title: s(r),
		value: b(e),
		min: f.opacity.min,
		max: f.opacity.max,
		step: f.opacity.step,
		defaultValue: 100,
		onChange: (e) => t({ [u.opacity]: X(Math.round(e), f.opacity) }),
		onCommit: () => n("opacity")
	}));
}
function ze() {
	let { Slider: e } = R.components, { Button: t, ProgressBar: n, Row: r, Select: i, Stack: o, Text: s } = R.ui, c = R.stores.useDevelopStore((e) => e.paramBag), l = R.stores.useDevelopStore((e) => e.photoId);
	R.stores.useCatalogStore((e) => e.photos);
	let u = R.catalog.useVisiblePhotos();
	V()((e) => e.tick);
	let p = R.develop.useCanvasToolHeld(), m = R.i18n.useT();
	L.useEffect(() => {
		let e = V();
		return e.getState().panelShown(!0), () => e.getState().panelShown(!1);
	}, []);
	let h = H().status(c), g = h.kind === "own", _ = g ? a : h.kind === "ready" || h.kind === "failed" ? h.id : "", v = u.filter((e) => e.id !== l).map((e) => ({
		value: e.id,
		label: R.catalog.photoDisplayName(e)
	})), y = [{
		value: a,
		label: m(Se)
	}, ...v];
	(h.kind === "ready" || h.kind === "failed") && (y.some((e) => e.value === h.id) || y.splice(1, 0, {
		value: h.id,
		label: h.name
	}));
	let b = h.kind === "missing" ? m("Missing: {name}", { name: h.name }) : m("Choose a photo"), x = W(), S = h.kind !== "none", C = S && !g, w = (h.kind === "ready" || h.kind === "failed") && H().drawing(h.id) ? m("Drawing {name}", { name: h.name }) : null;
	return L.useEffect(() => {
		g && p && R.develop.setCanvasTool(null);
	}, [g, p]), /* @__PURE__ */ L.createElement(o, {
		gap: 6,
		style: { padding: 12 }
	}, /* @__PURE__ */ L.createElement(i, {
		value: _,
		options: y,
		placeholder: b,
		ariaLabel: m("Photo laid over this one"),
		title: Le(h, m),
		onChange: (e) => {
			e && Ae(e);
		}
	}), w && /* @__PURE__ */ L.createElement(o, { gap: 4 }, /* @__PURE__ */ L.createElement(s, { tone: "secondary" }, w), /* @__PURE__ */ L.createElement(n, {
		indeterminate: !0,
		label: w
	})), /* @__PURE__ */ L.createElement(r, { gap: 4 }, /* @__PURE__ */ L.createElement(t, {
		size: "sm",
		active: p,
		disabled: !C,
		title: m(p ? "Stop placing the other photo (Esc)" : "Show handles on the photo: drag to move the other photo, a corner to size it, the knob above it to turn it"),
		onClick: () => R.develop.setCanvasTool(p ? null : Fe)
	}, m(p ? "Done" : "Place")), /* @__PURE__ */ L.createElement(t, {
		size: "sm",
		disabled: !S,
		title: m(g ? J.ownRemove : J.remove),
		onClick: () => void H().remove()
	}, m("Remove"))), S && /* @__PURE__ */ L.createElement(o, { gap: 2 }, /* @__PURE__ */ L.createElement(Re, {
		bag: c,
		set: Oe,
		done: K,
		opacityTip: g ? J.ownOpacity : J.opacity
	}), C && /* @__PURE__ */ L.createElement(L.Fragment, null, /* @__PURE__ */ L.createElement(e, {
		label: m("Size"),
		title: m(J.size),
		value: Y(x.scale, f.scale.step),
		min: f.scale.min,
		max: f.scale.max,
		step: f.scale.step,
		defaultValue: d.scale,
		onChange: (e) => G({ scale: X(Y(e, f.scale.step), f.scale) }),
		onCommit: () => K("size", q("size"))
	}), /* @__PURE__ */ L.createElement(e, {
		label: m("Rotation"),
		title: m(J.rotation),
		value: Y(x.angle, f.angle.step),
		min: f.angle.min,
		max: f.angle.max,
		step: f.angle.step,
		defaultValue: d.angle,
		onChange: (e) => G({ angle: X(Y(e, f.angle.step), f.angle) }),
		onCommit: () => K("rotate", q("rotate"))
	}))));
}
function Be({ scope: e }) {
	let { Stack: t } = R.ui;
	return /* @__PURE__ */ L.createElement(t, { gap: 2 }, /* @__PURE__ */ L.createElement(Re, {
		bag: e.getParams(),
		set: (t) => e.setParams(t),
		done: (t) => e.commit(`${F}: ${t}`),
		opacityTip: J.maskOpacity
	}));
}
function Ve() {
	let e = R.develop.useParamScope();
	return e.maskId === null ? /* @__PURE__ */ L.createElement(ze, null) : /* @__PURE__ */ L.createElement(Be, { scope: e });
}
//#endregion
//#region src/glsl.ts
var He = "\nvec3 cmOwn;\nbool cmOwnHeld = false;\nvec3 cmComposite(vec3 c, vec3 o, int m, float a, bool own) {\n  if (a <= 0.0) return c;\n  vec3 beyond = own ? c - clamp(c, 0.0, 1.0) : vec3(0.0);\n  return mix(c, slBlend(m, clamp(c, 0.0, 1.0), o) + beyond, a);\n}\nbool cmOverlayOwn() {\n  vec4 t = texelFetch(overlay, ivec2(0), 0);\n  return t.a > 0.3 && t.a < 0.7 && t.g > 0.9 && t.r < 0.1;\n}\nbool cmOverlayOk() {\n  vec4 t = texelFetch(overlay, ivec2(0), 0);\n  return t.a > 0.3 && t.a < 0.7 && t.r > 0.9 && t.g < 0.1;\n}\nbool cmPlaceOk() {\n  if (textureSize(place, 0).x < 3) return false;\n  float a = texelFetch(place, ivec2(1, 0), 0).a;\n  return a > 0.3 && a < 0.7;\n}\nvec4 cmOverlayAt(vec2 uv) {\n  vec4 p0 = texelFetch(place, ivec2(0, 0), 0);\n  vec4 p1 = texelFetch(place, ivec2(1, 0), 0);\n  vec2 centre = vec2(p0.x + p0.y / 1024.0, p0.z + p0.w / 1024.0);\n  float aspect = max(p1.z, 1e-3);\n  float frameAspect = max(texelFetch(place, ivec2(2, 0), 0).x, 1e-3);\n  ivec2 ts = textureSize(overlay, 0);\n  float oa = float(ts.x) / float(max(ts.y - 1, 1));\n  float h = min(1.0, frameAspect / oa) * p1.x;\n  vec2 size = vec2(h * oa, h);\n  float ang = p1.y * 6.28318530718;\n  vec2 d = vec2((uv.x - centre.x) * aspect, uv.y - centre.y);\n  vec2 q = vec2(cos(ang) * d.x + sin(ang) * d.y, -sin(ang) * d.x + cos(ang) * d.y);\n  vec2 o = q / max(size, vec2(1e-6)) + 0.5;\n  if (o.x < 0.0 || o.x > 1.0 || o.y < 0.0 || o.y > 1.0) return vec4(0.0);\n  float hh = float(ts.y);\n  float tv = clamp((1.0 + o.y * (hh - 1.0)) / hh, 1.5 / hh, 1.0 - 0.5 / hh);\n  return vec4(textureLod(overlay, vec2(o.x, tv), 0.0).rgb, 1.0);\n}\n", Ue = (e) => `
if (!cmOwnHeld) {
  cmOwn = c;
  cmOwnHeld = true;
}
if (opacity > 0.0) {
  bool cmSelf = cmOverlayOwn();
  vec4 cmO = vec4(0.0);
  if (cmSelf) cmO = vec4(clamp(cmOwn, 0.0, 1.0), 1.0);
  else if (cmPlaceOk() && cmOverlayOk()) cmO = cmOverlayAt(${e});
  c = cmComposite(c, cmO.rgb, mode, cmO.a * opacity / 100.0, cmSelf);
}
`;
//#endregion
//#region src/stage.ts
function We(e, n) {
	return {
		id: t,
		name: "Composite",
		phase: "effects",
		space: { encoding: "perceptual" },
		glsl: Ue(n ? "slPlaceUv" : "srcUv"),
		helpers: He,
		uniforms: [{
			key: "opacity",
			glslType: "float",
			default: 0,
			range: {
				min: f.opacity.min,
				max: f.opacity.max,
				step: f.opacity.step
			},
			label: "Composite opacity"
		}, {
			key: "mode",
			glslType: "int",
			default: 0,
			range: {
				min: 0,
				max: 15,
				step: 1
			},
			label: "Composite blend mode",
			display: { options: [...e] }
		}],
		textures: [{
			key: i,
			kind: "dynamic"
		}, {
			key: o,
			kind: "dynamic",
			perPhoto: !0,
			format: "rgba16f"
		}],
		mask: { maskable: !0 },
		dormantWhen: { opacity: 0 },
		presetScope: "per-image",
		dataKeys: [
			i,
			s,
			c
		]
	};
}
//#endregion
//#region src/index.tsx
var Z = null, Q = null, $ = [];
function Ge(e) {
	let t = new OffscreenCanvas(e.width, e.height).getContext("2d");
	return t ? (t.drawImage(e, 0, 0), t.getImageData(0, 0, e.width, e.height)) : null;
}
function Ke(e, t) {
	return e.catalog.contentsRevision?.(t);
}
function qe(e) {
	let n = () => e.stores.useDevelopStore.getState();
	return {
		photo: (t) => e.stores.useCatalogStore.getState().photos.find((e) => e.id === t),
		nameOf: (t) => e.catalog.photoDisplayName(t),
		openPhotoId: () => n().photoId,
		openBag: () => n().paramBag,
		openParams: () => n().params,
		openAspect: () => {
			let { width: e, height: t } = n().sourceSize;
			return e > 0 && t > 0 ? e / t : null;
		},
		geometry: (t, n) => e.develop.geometry(t, n),
		viewEdge: () => e.stores.useSettings.getState().developMaxEdge,
		setBag: (e) => n().setDynParams(e),
		commit: (e, t) => n().commitEdit(e, { detail: t }),
		look: (t) => e.catalog.getLook(t),
		renderFrame: async (t, n, r, i) => {
			let a = await e.develop.renderPhotoFrame(t, n, r, { maxEdge: i });
			if (!a) return null;
			try {
				return Ge(a);
			} finally {
				a.close();
			}
		},
		setPlaceTexture: (n, r) => e.setStageTexture(t, o, r, n)
	};
}
function Je() {
	let e = Z?.stores.useDevelopStore.getState();
	e && (e.setDynParams(C()), e.commitEdit("Composite reset", { detail: "All settings" }));
}
var Ye = (e) => "registerLibraryGrouping" in e;
function Xe(e) {
	Te(e), Z = e, Q?.dispose();
	let a = new we(qe(e));
	Q = a, Ee(a), e.registerProcessingStage(We(e.develop.blendModes.map((e) => e.label), Ye(e))), e.setStageTextureProvider(t, i, a.provideOverlay, { exportCopies: !0 }), e.setStageTextureProvider(t, o, a.providePlace), e.registerPanel({
		id: n,
		title: "Composite",
		component: Ve,
		defaultDock: {
			module: "develop",
			direction: "right",
			width: 268
		},
		modules: ["develop"],
		onReset: Je,
		mask: {
			component: Ve,
			owns: [u.opacity, u.mode]
		}
	}), e.registerGridMenuItem({
		id: r,
		label: "Composite onto the open photo",
		enabled: (t) => t.length === 1 && e.stores.useDevelopStore.getState().photoId !== null,
		onClick: (e) => {
			e.length === 1 && Ae(e[0]);
		}
	});
	let s = (e, t) => e.photoId !== t.photoId || e.paramBag !== t.paramBag || e.params !== t.params || e.sourceSize !== t.sourceSize, c = (n) => {
		e.dropStageTextureVariants(t, i, n), n !== e.stores.useDevelopStore.getState().photoId && e.dropStageTextureVariants(t, o, n);
	};
	for (let e of $) e();
	$ = [
		e.stores.useDevelopStore.subscribe((e, t) => {
			s(e, t) && a.syncOpen();
		}),
		e.events.onBroadcast((e) => {
			let t = e.type === "edit-update" ? e.payload.photoId : null;
			t && c(t);
		}),
		e.stores.useCatalogStore.subscribe((n, r) => {
			if (n.photos === r.photos) return;
			let o = new Map(n.photos.map((e) => [e.id, e]));
			for (let t of r.photos) {
				let n = o.get(t.id);
				n && n !== t && Ke(e, n) !== Ke(e, t) && c(n.id);
			}
			let s = r.photos.filter((e) => !o.has(e.id));
			a.noteRemoved(s);
			for (let n of s) e.dropStageTextureVariants(t, i, n.id);
		}),
		a.onChange(() => V().getState().bump()),
		V().subscribe((t, n) => {
			t.panels === 0 && n.panels > 0 && e.develop.setCanvasTool(null);
		})
	], a.syncOpen();
}
function Ze() {
	if (Z) {
		Z = null;
		for (let e of $) e();
		$ = [], Q?.dispose(), Q = null, De();
	}
}
//#endregion
export { Xe as activate, Ze as deactivate, qe as hostFor };

//# sourceMappingURL=index.js.map