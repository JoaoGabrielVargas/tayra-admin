import { useEffect, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import vistaAerea from '../../assets/vista-aerea.jpeg';
import type { EspacoId, StatusOca } from '../../types';
import { formatCurrency } from '../../utils/formatters';

export interface OcaInfo {
  id: number;
  status: StatusOca;
  capacidade: number;
  precoPorNoite: number;
  clienteNome?: string;
  checkOut?: string;
}

export interface EspacoExtraInfo {
  status: StatusOca;
  clienteNome?: string;
  detalhe?: string;
}

interface OcaMapProps {
  ocas: OcaInfo[];
  onOcaClick?: (id: number) => void;
  onEspacoClick?: (espacoId: EspacoId) => void;
  campingInfo?: EspacoExtraInfo;
  eventoInfo?: EspacoExtraInfo;
  selected?: number | null;
}

type CategoriaMarco = 'camping' | 'evento' | 'estrutura' | 'lazer';

interface MarcoMapa {
  numero: number;
  nome: string;
  categoria: CategoriaMarco;
  x: number;
  y: number;
  descricao: string;
  espacoId?: EspacoId;
}

const STATUS_FILL: Record<StatusOca, { fill: string; stroke: string; glow: string; label: string }> = {
  disponivel: { fill: '#4A7C5F', stroke: '#F7F5F0', glow: '#4A7C5F55', label: 'Disponível' },
  ocupada:    { fill: '#C87D55', stroke: '#F7F5F0', glow: '#C87D5555', label: 'Ocupada' },
  reservada:  { fill: '#E8A93A', stroke: '#1C3028', glow: '#E8A93A55', label: 'Reservada' },
  manutencao: { fill: '#8A6B56', stroke: '#F7F5F0', glow: '#8A6B5655', label: 'Manutenção' },
};

const MAP_VIEWBOX = { x: 450, y: 40, width: 800, height: 770 };
const MAX_ZOOM = 4;

interface MapViewport {
  zoom: number;
  x: number;
  y: number;
}

interface MapDrag {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  unitsPerPixel: number;
  moved: boolean;
}

// Coordenadas das ocas na imagem; a numeração segue da direita para a esquerda.
const OCA_POSITIONS: Array<{ id: number; x: number; y: number }> = [
  { id: 6, x: 664, y: 369 },
  { id: 5, x: 673, y: 391 },
  { id: 4, x: 687, y: 411 },
  { id: 3, x: 704, y: 421 },
  { id: 2, x: 724, y: 421 },
  { id: 1, x: 744, y: 421 },
];

// Todos os demais marcos de vista-aerea-marcos.jpeg (excluindo 10 - Banheiros)
const MARCOS_MAPA: MarcoMapa[] = [
  { numero: 1, nome: 'Portaria', categoria: 'estrutura', x: 755, y: 72, descricao: 'Entrada principal — Estrada do Mirante' },
  { numero: 3, nome: 'Camping', categoria: 'camping', x: 668, y: 275, descricao: 'Área de barracas na mata (R$ 60/pessoa)', espacoId: 'camping' },
  { numero: 4, nome: 'Opy', categoria: 'estrutura', x: 790, y: 488, descricao: 'Espaço de convivência e práticas' },
  { numero: 5, nome: 'Sala Imyra', categoria: 'evento', x: 854, y: 522, descricao: 'Salão principal para vivências e encontros', espacoId: 'evento' },
  { numero: 6, nome: 'Redário', categoria: 'lazer', x: 793, y: 518, descricao: 'Área de descanso com redes' },
  { numero: 7, nome: 'Terraço Panorâmico', categoria: 'lazer', x: 796, y: 558, descricao: 'Mirante para contemplação da mata' },
  { numero: 8, nome: 'Ipy Ecobar', categoria: 'estrutura', x: 832, y: 505, descricao: 'Bar, bebidas e alimentação' },
  { numero: 9, nome: 'Bazar da Saudade', categoria: 'estrutura', x: 829, y: 558, descricao: 'Loja e artesanato local' },
  // Marco 10 (Banheiros) omitido intencionalmente (não requer reserva)
  { numero: 11, nome: 'Espaço Curumim', categoria: 'lazer', x: 932, y: 525, descricao: 'Área infantil e recreação' },
  { numero: 12, nome: 'Praça da Maromba', categoria: 'lazer', x: 980, y: 622, descricao: 'Gramado aberto e atividades ao ar livre' },
  { numero: 13, nome: 'Chalé', categoria: 'estrutura', x: 1192, y: 560, descricao: 'Acomodação / apoio na mata' },
  { numero: 14, nome: 'Círculo do Fogo', categoria: 'lazer', x: 1024, y: 738, descricao: 'Fogueira para encontros noturnos' },
  { numero: 15, nome: 'Platô de Eventos 1', categoria: 'evento', x: 1100, y: 780, descricao: 'Área aberta para cerimônias e eventos', espacoId: 'evento' },
  { numero: 16, nome: 'Platô de Eventos 2', categoria: 'evento', x: 1095, y: 695, descricao: 'Platô principal para casamentos e festas', espacoId: 'evento' },
  { numero: 17, nome: 'Templo do Bambu', categoria: 'evento', x: 1218, y: 765, descricao: 'Espaço imersivo cercado por bambuzal', espacoId: 'evento' },
  { numero: 18, nome: 'Residência', categoria: 'estrutura', x: 1232, y: 538, descricao: 'Casa sede / administração' },
  { numero: 19, nome: 'Tenda da Ilha', categoria: 'lazer', x: 506, y: 770, descricao: 'Tenda terapêutica na ilha' },
  { numero: 20, nome: 'Pirâmide', categoria: 'lazer', x: 475, y: 745, descricao: 'Estrutura piramidal de meditação' },
  { numero: 21, nome: 'Deck', categoria: 'lazer', x: 505, y: 725, descricao: 'Deck de madeira na ilha' },
  { numero: 22, nome: 'Percurso de Kneipp', categoria: 'lazer', x: 575, y: 755, descricao: 'Trilha sensorial terapêutica' },
  { numero: 23, nome: 'Base de Apoio', categoria: 'estrutura', x: 555, y: 785, descricao: 'Suporte operacional da ilha' },
  { numero: 24, nome: 'Mina de Argila', categoria: 'lazer', x: 525, y: 745, descricao: 'Argiloterapia natural' },
  { numero: 25, nome: 'Banheiras de Imersão', categoria: 'lazer', x: 550, y: 765, descricao: 'Banhos de imersão ao ar livre' },
];

type TooltipTarget =
  | { kind: 'oca'; id: number; x: number; y: number }
  | { kind: 'marco'; marco: MarcoMapa };

export function OcaMap({
  ocas,
  onOcaClick,
  onEspacoClick,
  campingInfo,
  eventoInfo,
  selected,
}: OcaMapProps) {
  const [tooltip, setTooltip] = useState<TooltipTarget | null>(null);
  const [mostrarTodosMarcos, setMostrarTodosMarcos] = useState(true);
  const [viewport, setViewport] = useState<MapViewport>({ ...MAP_VIEWBOX, zoom: 1 });
  const [dragging, setDragging] = useState(false);
  const viewportRef = useRef(viewport);
  const zoomFrameRef = useRef<number | null>(null);
  const dragRef = useRef<MapDrag | null>(null);
  const suppressMapClickRef = useRef(false);
  const mapSvgRef = useRef<SVGSVGElement | null>(null);
  const updateZoomRef = useRef<(nextZoom: number, focus?: { x: number; y: number }) => void>(() => {});

  const viewBoxWidth = MAP_VIEWBOX.width / viewport.zoom;
  const viewBoxHeight = MAP_VIEWBOX.height / viewport.zoom;
  const tooltipScale = 1 / viewport.zoom;

  const applyViewport = (nextViewport: MapViewport) => {
    viewportRef.current = nextViewport;
    setViewport(nextViewport);
  };

  const animateViewport = (target: MapViewport) => {
    if (zoomFrameRef.current !== null) cancelAnimationFrame(zoomFrameRef.current);

    const start = viewportRef.current;
    const startWidth = MAP_VIEWBOX.width / start.zoom;
    const targetWidth = MAP_VIEWBOX.width / target.zoom;
    const startedAt = performance.now();
    const duration = 200;

    const step = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      const width = startWidth + (targetWidth - startWidth) * eased;
      applyViewport({
        zoom: MAP_VIEWBOX.width / width,
        x: start.x + (target.x - start.x) * eased,
        y: start.y + (target.y - start.y) * eased,
      });

      if (progress < 1) {
        zoomFrameRef.current = requestAnimationFrame(step);
      } else {
        zoomFrameRef.current = null;
      }
    };

    zoomFrameRef.current = requestAnimationFrame(step);
  };

  useEffect(() => () => {
    if (zoomFrameRef.current !== null) cancelAnimationFrame(zoomFrameRef.current);
  }, []);

  const updateZoom = (nextZoom: number, focus?: { x: number; y: number }) => {
    const boundedZoom = Math.max(1, Math.min(MAX_ZOOM, nextZoom));
    const current = viewportRef.current;
    if (boundedZoom === current.zoom) return;
    if (boundedZoom === 1) {
      animateViewport({ ...MAP_VIEWBOX, zoom: 1 });
      return;
    }

    const currentWidth = MAP_VIEWBOX.width / current.zoom;
    const currentHeight = MAP_VIEWBOX.height / current.zoom;
    const focusX = focus?.x ?? current.x + currentWidth / 2;
    const focusY = focus?.y ?? current.y + currentHeight / 2;
    const targetWidth = MAP_VIEWBOX.width / boundedZoom;
    const targetHeight = MAP_VIEWBOX.height / boundedZoom;
    animateViewport({
      zoom: boundedZoom,
      x: focusX - targetWidth / 2,
      y: focusY - targetHeight / 2,
    });
  };

  useEffect(() => {
    updateZoomRef.current = updateZoom;
  });

  useEffect(() => {
    const svg = mapSvgRef.current;
    if (!svg) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.deltaY === 0) return;

      const current = viewportRef.current;
      const screenMatrix = svg.getScreenCTM();
      if (!screenMatrix) return;

      const pointer = svg.createSVGPoint();
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const focus = pointer.matrixTransform(screenMatrix.inverse());
      updateZoomRef.current(current.zoom * Math.exp(-event.deltaY * 0.0012), focus);
    };

    svg.addEventListener('wheel', handleWheel, { passive: false });
    return () => svg.removeEventListener('wheel', handleWheel);
  }, []);

  const getOca = (id: number) => ocas.find((o) => o.id === id);

  const marcosVisiveis = mostrarTodosMarcos
    ? MARCOS_MAPA
    : MARCOS_MAPA.filter((m) => m.categoria === 'camping' || m.categoria === 'evento');

  const handleMarcoClick = (marco: MarcoMapa) => {
    if (marco.espacoId && onEspacoClick) {
      onEspacoClick(marco.espacoId);
      return;
    }
    setTooltip((prev) =>
      prev?.kind === 'marco' && prev.marco.numero === marco.numero ? null : { kind: 'marco', marco }
    );
  };

  const getTooltipPosition = (pointX: number, pointY: number, width: number, height: number) => {
    const zoom = viewport.zoom;
    const tooltipWidth = width / zoom;
    const tooltipHeight = height / zoom;
    const padding = 24 / zoom;
    const gap = 22 / zoom;
    const minX = viewport.x + padding;
    const minY = viewport.y + padding;
    const maxX = viewport.x + viewBoxWidth - tooltipWidth - padding;
    const maxY = viewport.y + viewBoxHeight - tooltipHeight - padding;
    const preferredX = pointX > viewport.x + viewBoxWidth / 2
      ? pointX - tooltipWidth - gap
      : pointX + gap;
    const preferredY = pointY > viewport.y + viewBoxHeight / 2
      ? pointY - tooltipHeight - gap
      : pointY + gap;

    return {
      x: Math.max(minX, Math.min(maxX, preferredX)),
      y: Math.max(minY, Math.min(maxY, preferredY)),
    };
  };

  return (
    <div className="relative w-full space-y-3">
      {/* Filtro discreto de camadas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-0.5 rounded-organic bg-linho-200/80 border border-linho-300 text-[11px]">
          <button
            type="button"
            onClick={() => setMostrarTodosMarcos(true)}
            className={`px-2.5 py-1 rounded-[9px] font-medium transition-colors ${
              mostrarTodosMarcos ? 'bg-mata-800 text-white shadow-organic-sm' : 'text-cedro-600 hover:text-mata-900'
            }`}
          >
            Todos os marcos
          </button>
          <button
            type="button"
            onClick={() => setMostrarTodosMarcos(false)}
            className={`px-2.5 py-1 rounded-[9px] font-medium transition-colors ${
              !mostrarTodosMarcos ? 'bg-mata-800 text-white shadow-organic-sm' : 'text-cedro-600 hover:text-mata-900'
            }`}
          >
            Só reservas
          </button>
        </div>
        <span className="text-[11px] text-cedro-500">
          Roda ou controles para zoom; arraste para mover
        </span>
      </div>

      {/* Enquadramento cobre todas as áreas marcadas e mantém os pontos legíveis */}
      <div className="relative w-full overflow-hidden rounded-organic-lg border border-linho-300 shadow-organic-sm bg-mata-950 aspect-[6/5]">
        <div className="absolute right-3 top-3 z-10 flex flex-col overflow-hidden rounded-organic border border-linho-300 bg-white/95 shadow-organic-sm">
          <button
            type="button"
            aria-label="Aumentar zoom do mapa"
            title="Aumentar zoom"
            disabled={viewport.zoom >= MAX_ZOOM}
            onClick={() => updateZoom(viewportRef.current.zoom * 1.25)}
            className="flex h-9 w-9 items-center justify-center text-mata-800 transition-colors hover:bg-mata-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomIn size={18} />
          </button>
          <span className="border-y border-linho-200 py-1 text-center text-[10px] font-medium tabular-nums text-cedro-600">
            {Math.round(viewport.zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Diminuir zoom do mapa"
            title="Diminuir zoom"
            disabled={viewport.zoom <= 1}
            onClick={() => updateZoom(viewportRef.current.zoom / 1.25)}
            className="flex h-9 w-9 items-center justify-center text-mata-800 transition-colors hover:bg-mata-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomOut size={18} />
          </button>
          <button
            type="button"
            aria-label="Restaurar zoom do mapa"
            title="Restaurar zoom"
            disabled={viewport.zoom === 1}
            onClick={() => updateZoom(1)}
            className="flex h-9 w-9 items-center justify-center border-t border-linho-200 text-mata-800 transition-colors hover:bg-mata-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw size={15} />
          </button>
        </div>
        <svg
          ref={mapSvgRef}
          viewBox={`${viewport.x} ${viewport.y} ${viewBoxWidth} ${viewBoxHeight}`}
          preserveAspectRatio="xMidYMid meet"
          tabIndex={0}
          aria-label="Mapa interativo. Use a roda do mouse para aproximar e arraste para mover."
          className={`w-full h-full block select-none touch-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ambar-400 ${
            viewport.zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
          }`}
          onPointerDown={(event) => {
            event.currentTarget.focus();
            if (event.button !== 0) return;
            if (zoomFrameRef.current !== null) {
              cancelAnimationFrame(zoomFrameRef.current);
              zoomFrameRef.current = null;
            }

            const currentViewport = viewportRef.current;
            if (currentViewport.zoom <= 1) return;

            const rect = event.currentTarget.getBoundingClientRect();
            dragRef.current = {
              pointerId: event.pointerId,
              startClientX: event.clientX,
              startClientY: event.clientY,
              startX: currentViewport.x,
              startY: currentViewport.y,
              unitsPerPixel: Math.max(viewBoxWidth / rect.width, viewBoxHeight / rect.height),
              moved: false,
            };
            if (event.target === event.currentTarget) {
              event.currentTarget.setPointerCapture(event.pointerId);
            }
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current;
            if (!drag || drag.pointerId !== event.pointerId) return;

            const deltaX = event.clientX - drag.startClientX;
            const deltaY = event.clientY - drag.startClientY;
            if (!drag.moved && Math.hypot(deltaX, deltaY) < 3) return;

            drag.moved = true;
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
              event.currentTarget.setPointerCapture(event.pointerId);
            }
            setDragging(true);
            applyViewport({
              ...viewportRef.current,
              x: drag.startX - deltaX * drag.unitsPerPixel,
              y: drag.startY - deltaY * drag.unitsPerPixel,
            });
          }}
          onPointerUp={(event) => {
            const drag = dragRef.current;
            if (drag?.pointerId !== event.pointerId) return;
            suppressMapClickRef.current = drag.moved;
            dragRef.current = null;
            setDragging(false);
          }}
          onPointerCancel={(event) => {
            if (dragRef.current?.pointerId !== event.pointerId) return;
            dragRef.current = null;
            setDragging(false);
          }}
          onClickCapture={(event) => {
            if (!suppressMapClickRef.current) return;
            suppressMapClickRef.current = false;
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={() => setTooltip(null)}
        >
          <image
            href={vistaAerea}
            x="0"
            y="0"
            width="1600"
            height="880"
            preserveAspectRatio="xMidYMid meet"
          />

          {/* Demais marcos do parque visíveis na área */}
          {marcosVisiveis.map((marco) => {
            const isCamping = marco.categoria === 'camping';
            const isEvento = marco.categoria === 'evento';

            const campingStatus = campingInfo?.status || 'disponivel';
            const eventoStatus = eventoInfo?.status || 'disponivel';

            let fill = '#F7F5F0';
            let stroke = '#1C3028';
            let textColor = '#1C3028';
            let radius = 9;

            if (isCamping) {
              const cfg = STATUS_FILL[campingStatus];
              fill = cfg.fill;
              stroke = cfg.stroke;
              textColor = campingStatus === 'reservada' ? '#1C3028' : '#FFFFFF';
              radius = 11;
            } else if (isEvento) {
              fill = eventoStatus === 'ocupada' || eventoStatus === 'reservada' ? '#C87D55' : '#2D5240';
              stroke = '#F7F5F0';
              textColor = '#FFFFFF';
              radius = 10;
            }

            const isHovered = tooltip?.kind === 'marco' && tooltip.marco.numero === marco.numero;

            return (
              <g
                key={`marco-${marco.numero}`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  handleMarcoClick(marco);
                }}
                onMouseEnter={() => setTooltip({ kind: 'marco', marco })}
                onMouseLeave={() => setTooltip(null)}
              >
                {isCamping && (
                  <circle cx={marco.x} cy={marco.y} r={14} fill={STATUS_FILL[campingStatus].glow} />
                )}
                {isHovered && (
                  <circle cx={marco.x} cy={marco.y} r={radius + 4} fill="#E8A93A" fillOpacity="0.4" />
                )}
                <circle
                  cx={marco.x}
                  cy={marco.y}
                  r={radius}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isCamping || isEvento ? 1.5 : 1.2}
                  style={{ filter: 'drop-shadow(0 1px 3px rgba(13,30,22,0.55))' }}
                />
                <text
                  x={marco.x}
                  y={marco.y + (isCamping ? 3 : 2.5)}
                  textAnchor="middle"
                  fill={textColor}
                  fontSize={isCamping ? '10' : isEvento ? '9' : '8.5'}
                  fontWeight="700"
                  fontFamily="Inter, sans-serif"
                >
                  {isCamping ? 'C' : marco.numero}
                </text>
              </g>
            );
          })}

          {/* As 6 Ocas numeradas (com fontes maiores e marcadores destacados para boa legibilidade no zoom) */}
          {OCA_POSITIONS.map(({ id, x, y }) => {
            const oca = getOca(id);
            const status: StatusOca = oca?.status || 'disponivel';
            const { fill, stroke, glow } = STATUS_FILL[status];
            const isSelected = selected === id;
            const isHovered = tooltip?.kind === 'oca' && tooltip.id === id;

            return (
              <g
                key={`oca-${id}`}
                className={onOcaClick ? 'cursor-pointer' : ''}
                onClick={(e) => {
                  e.stopPropagation();
                  onOcaClick?.(id);
                }}
                onMouseEnter={() => setTooltip({ kind: 'oca', id, x, y })}
                onMouseLeave={() => setTooltip(null)}
              >
                {(isSelected || isHovered) && (
                  <circle cx={x} cy={y} r={14} fill="#E8A93A" fillOpacity="0.45" />
                )}
                <circle cx={x} cy={y} r={9} fill={glow} />
                <circle
                  cx={x}
                  cy={y}
                  r={8.5}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth="1.5"
                  style={{ filter: 'drop-shadow(0 1px 4px rgba(13,30,22,0.65))' }}
                />
                <text
                  x={x}
                  y={y + 2.4}
                  textAnchor="middle"
                  fill={status === 'reservada' ? '#1C3028' : '#FFFFFF'}
                  fontSize="9.5"
                  fontWeight="800"
                  fontFamily="Inter, sans-serif"
                >
                  {id}
                </text>
              </g>
            );
          })}

          {/* Tooltip SVG dinâmico */}
          {tooltip && (() => {
            if (tooltip.kind === 'oca') {
              const oca = getOca(tooltip.id);
              if (!oca) return null;
              const boxW = 300;
              const boxH = oca.checkOut ? 118 : 96;
              const { x: tx, y: ty } = getTooltipPosition(tooltip.x, tooltip.y, boxW, boxH);
              const statusText =
                oca.status === 'ocupada'
                  ? oca.clienteNome || 'Ocupada'
                  : STATUS_FILL[oca.status].label;
              const clipped = statusText.length > 26 ? statusText.slice(0, 25) + '…' : statusText;

              return (
                <g
                  className="pointer-events-none"
                  transform={`translate(${tx} ${ty}) scale(${tooltipScale}) translate(${-tx} ${-ty})`}
                >
                  <rect
                    x={tx}
                    y={ty}
                    width={boxW}
                    height={boxH}
                    rx="14"
                    fill="#FDFCFA"
                    stroke="#A8C9B5"
                    strokeWidth="2"
                    style={{ filter: 'drop-shadow(0 8px 20px rgba(28,48,40,0.28))' }}
                  />
                  <text x={tx + 18} y={ty + 30} fontSize="20" fontWeight="700" fill="#1C3028" fontFamily="Fraunces, Georgia, serif">
                    Oca {oca.id}
                  </text>
                  <text x={tx + 18} y={ty + 54} fontSize="16" fontWeight="600" fill="#4A7C5F" fontFamily="Inter, sans-serif">
                    {clipped}
                  </text>
                  <text x={tx + 18} y={ty + 78} fontSize="15" fill="#6B5240" fontFamily="Inter, sans-serif">
                    {oca.capacidade} hósp. · {formatCurrency(oca.precoPorNoite)}/noite
                  </text>
                  {oca.checkOut && (
                    <text x={tx + 18} y={ty + 102} fontSize="15" fontWeight="600" fill="#C87D55" fontFamily="Inter, sans-serif">
                      Saída: {oca.checkOut}
                    </text>
                  )}
                </g>
              );
            }

            const { marco } = tooltip;
            const boxW = 340;
            const extraInfo =
              marco.categoria === 'camping'
                ? campingInfo?.clienteNome || STATUS_FILL[campingInfo?.status || 'disponivel'].label
                : marco.categoria === 'evento'
                  ? eventoInfo?.detalhe || STATUS_FILL[eventoInfo?.status || 'disponivel'].label
                  : marco.descricao;
            const boxH = 88;
            const { x: tx, y: ty } = getTooltipPosition(marco.x, marco.y, boxW, boxH);
            const sub = extraInfo.length > 36 ? extraInfo.slice(0, 35) + '…' : extraInfo;

            return (
              <g
                className="pointer-events-none"
                transform={`translate(${tx} ${ty}) scale(${tooltipScale}) translate(${-tx} ${-ty})`}
              >
                <rect
                  x={tx}
                  y={ty}
                  width={boxW}
                  height={boxH}
                  rx="14"
                  fill="#FDFCFA"
                  stroke="#A8C9B5"
                  strokeWidth="2"
                  style={{ filter: 'drop-shadow(0 8px 20px rgba(28,48,40,0.28))' }}
                />
                <text x={tx + 18} y={ty + 32} fontSize="19" fontWeight="700" fill="#1C3028" fontFamily="Fraunces, Georgia, serif">
                  {marco.numero}. {marco.nome}
                </text>
                <text x={tx + 18} y={ty + 62} fontSize="15" fill="#6B5240" fontFamily="Inter, sans-serif">
                  {sub}
                </text>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Atalhos rápidos das Ocas (facilita toque no celular) + Legenda */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap gap-1.5">
          {ocas.map((oca) => {
            const { fill } = STATUS_FILL[oca.status];
            return (
              <button
                key={`pill-oca-${oca.id}`}
                type="button"
                onClick={() => onOcaClick?.(oca.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-organic-full bg-white border border-linho-200 hover:border-mata-400 text-xs font-medium text-mata-900 transition-colors"
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: fill }} />
                Oca {oca.id}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-3">
          {(Object.entries(STATUS_FILL) as [StatusOca, typeof STATUS_FILL[StatusOca]][]).map(([s, { fill, label }]) => (
            <div key={s} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: fill }} />
              <span className="text-xs text-cedro-500">{label}</span>
            </div>
          ))}
          {mostrarTodosMarcos && (
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block bg-linho-50 border border-mata-900" />
              <span className="text-xs text-cedro-500">Marcos</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
