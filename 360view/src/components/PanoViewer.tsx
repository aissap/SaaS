"use client";

import * as React from "react";
import { cn } from "./ui";
import { ChevronLeft, ChevronRight, Maximize, Minimize, Compass, Info, Link as LinkIcon } from "lucide-react";

const PANELLUM_JS = "https://cdn.jsdelivr.net/npm/pannellum@2.5.6/build/pannellum.js";
const PANELLUM_CSS = "https://cdn.jsdelivr.net/npm/pannellum@2.5.6/build/pannellum.css";

interface Scene {
  id: string;
  title: string;
  description?: string | null;
  image_url: string;
  thumbnail_url?: string | null;
  yaw: number;
  pitch: number;
  hfov: number;
  pitch_min: number;
  pitch_max: number;
  min_yaw?: number | null;
  max_yaw?: number | null;
  order_index: number;
  is_cover: boolean;
}

interface Hotspot {
  id: string;
  scene_id: string;
  type: "scene" | "info";
  yaw: number;
  pitch: number;
  target_scene_id?: string | null;
  title?: string | null;
  content?: string | null;
  image_url?: string | null;
  order_index: number;
}

interface PanoViewerProps {
  scenes: Scene[];
  hotspots: Hotspot[];
  className?: string;
  width?: number;
  height?: number;
  autoRotate?: number;
}

export function PanoViewer({ scenes, hotspots, className, width = 800, height = 450, autoRotate }: PanoViewerProps): React.JSX.Element {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = React.useState<any>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [currentScene, setCurrentScene] = React.useState<string | null>(scenes.length ? scenes[0].id : null);
  const [fullscreen, setFullscreen] = React.useState(false);
  const [hotspotOpen, setHotspotOpen] = React.useState<Hotspot | null>(null);

  const hotspotsByScene = React.useMemo(() => {
    const map = new Map<string, Hotspot[]>();
    for (const h of hotspots) {
      const arr = map.get(h.scene_id) ?? [];
      arr.push(h);
      map.set(h.scene_id, arr);
    }
    return map;
  }, [hotspots]);

  React.useEffect(() => {
    let script: HTMLScriptElement | null = null;
    let link: HTMLLinkElement | null = null;

    function load() {
      return new Promise<void>((resolve) => {
        if (window.pannellum) return resolve();
        link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = PANELLUM_CSS;
        document.head.appendChild(link);

        script = document.createElement("script");
        script.src = PANELLUM_JS;
        script.onload = () => resolve();
        script.onerror = () => resolve();
        document.head.appendChild(script);
      });
    }

    load().then(() => {
      if (!containerRef.current) return;
      const cover = scenes.find((s) => s.is_cover) || scenes[0];
      if (!cover) return;

      const buildHotspots = (sceneId: string) =>
        hotspots
          .filter((h) => h.scene_id === sceneId)
          .map((h) => ({
            pitch: h.pitch,
            yaw: h.yaw,
            type: h.type === "scene" ? "scene" : "info",
            text: h.title || (h.type === "scene" ? "Next scene" : "Info"),
            ...(h.type === "scene" && h.target_scene_id ? { targetSceneId: h.target_scene_id } : {}),
            ...(h.type === "info" && h.content ? { content: h.content } : {}),
          }));

      const pv = window.pannellum.viewer(containerRef.current, {
        type: "equirectangular",
        panorama: cover.image_url,
        yaw: cover.yaw,
        pitch: cover.pitch,
        hfov: cover.hfov,
        pitchMin: cover.pitch_min,
        pitchMax: cover.pitch_max,
        minYaw: cover.min_yaw ?? -180,
        maxYaw: cover.max_yaw ?? 180,
        autoRotate: autoRotate ?? 0,
        showControls: true,
        keyboardZoom: true,
        mouseZoom: true,
        touchZoom: true,
        showFullscreenCtrl: true,
        autoLoad: true,
      });

      if (buildHotspots(cover.id).length > 0) {
        pv.addHotspot(buildHotspots(cover.id), cover.id);
      }

      setViewer(pv);
      setLoaded(true);

      pv.on("scenechange", () => {
        const active = pv.getScene?.();
        const scene = scenes.find((s) => s.id === active);
        setCurrentScene(scene ? scene.id : null);
        setHotspotOpen(null);
        if (scene) {
          const hs = buildHotspots(scene.id);
          if (hs.length > 0) pv.addHotspot(hs, scene.id);
        }
      });
    });

    return () => {
      try {
        if (viewer) viewer.destroy?.();
      } catch {}
      if (script) script.remove();
      if (link) link.remove();
    };
  }, [scenes, autoRotate]);

  const switchScene = (sceneId: string) => {
    if (!viewer) return;
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    viewer.switchScene(scene.id);
    setCurrentScene(scene.id);
    setHotspotOpen(null);
  };

  const handleHotspotClick = (hotspot: Hotspot) => {
    if (hotspot.type === "scene" && hotspot.target_scene_id) {
      switchScene(hotspot.target_scene_id);
    } else {
      setHotspotOpen(hotspot);
    }
  };

  const toggleFullscreen = () => {
    if (!viewer) return;
    viewer.toggleFullscreen?.();
    setFullscreen((f) => !f);
  };

  return (
    <div className={cn("relative bg-slate-900 rounded-xl overflow-hidden shadow-lg", className)} style={{ width, height }}>
      {/* Viewport */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Loading */}
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
          <p className="mt-3 text-sm text-slate-400">Loading panorama…</p>
        </div>
      )}

      {/* Scene strip (thumbnails) */}
      <div className="absolute bottom-0 left-0 right-0 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-t border-slate-200 dark:border-slate-700/50 flex items-center gap-2 px-3 pb-2">
        <button
          onClick={() => scenes.length > 1 && switchScene(scenes[scenes.length - 1].id)}
          disabled={scenes.length <= 1}
          className="p-1.5 rounded-md text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 disabled:opacity-30"
          title="Previous scene"
        >
          <ChevronLeft size="16" strokeWidth="2" />
        </button>
        <div className="flex-1 overflow-x-auto no-scrollbar py-1">
          <div className="flex gap-2">
            {scenes.map((scene) => (
              <button
                key={scene.id}
                onClick={() => switchScene(scene.id)}
                className={cn(
                  "shrink-0 w-16 h-10 rounded-lg border flex-shrink-0 overflow-hidden",
                  scene.id === currentScene
                    ? "border-brand-500 ring-2 ring-brand-500"
                    : "border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-500",
                )}
                title={scene.title}
              >
                <img src={scene.thumbnail_url || scene.image_url} alt={scene.title} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={() => scenes.length > 1 && switchScene(scenes[0].id)}
          disabled={scenes.length <= 1}
          className="p-1.5 rounded-md text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 disabled:opacity-30"
          title="Next scene"
        >
          <ChevronRight size="16" strokeWidth="2" />
        </button>
      </div>

      {/* Fullscreen toggle */}
      <button
        onClick={toggleFullscreen}
        className="absolute top-3 right-3 z-20 p-2 rounded-md bg-white/90 dark:bg-slate-800 text-slate-600 dark:text-slate-200 shadow-sm hover:bg-white dark:hover:bg-slate-700 transition-colors"
        aria-label="Toggle fullscreen"
      >
        {fullscreen ? <Minimize size="18" strokeWidth="2" /> : <Maximize size="18" strokeWidth="2" />}
      </button>

      {/* Hotspot info card */}
      {hotspotOpen && (
        <div className="absolute left-1/2 top-1/4 -translate-x-1/2 z-30 w-[340px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-5 animate-in">
          <button
            onClick={() => setHotspotOpen(null)}
            className="absolute top-2 right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <span className="text-sm leading-none">×</span>
          </button>
          {hotspotOpen.title && <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">{hotspotOpen.title}</h3>}
          {hotspotOpen.content && <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">{hotspotOpen.content}</p>}
          {hotspotOpen.image_url && (
            <img src={hotspotOpen.image_url} alt="" className="w-full h-24 object-cover rounded-lg mb-3" />
          )}
          <button onClick={() => setHotspotOpen(null)} className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">
            Close
          </button>
        </div>
      )}

      {/* Gyroscope hint (mobile) */}
      <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 hidden md:block flex items-center gap-1 px-2 py-1 rounded-full bg-black/60 text-white text-xs">
        <Compass size="12" strokeWidth="1.5" />
        <span>Pan & tilt to look around</span>
      </div>
    </div>
  );
}

export function SceneStrip({ scenes, currentSceneId, onSelect }: { scenes: Scene[]; currentSceneId?: string | null; onSelect: (id: string) => void }): React.JSX.Element {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
      {scenes.map((scene) => (
        <button
          key={scene.id}
          onClick={() => onSelect(scene.id)}
          className={cn(
            "shrink-0 w-20 h-14 rounded-lg border flex-shrink-0 overflow-hidden flex flex-col items-center justify-center gap-1 px-1",
            scene.id === currentSceneId
              ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30"
              : "border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-500",
          )}
        >
          <img src={scene.thumbnail_url || scene.image_url} alt={scene.title} className="w-full h-10 object-cover" />
          <span className="text-xs truncate text-slate-600 dark:text-slate-400">{scene.title}</span>
        </button>
      ))}
    </div>
  );
}
