
import { useEffect, useRef, useState } from "react";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export default function SketchDesigner() {
  const [image, setImage] = useState(null);
  const [scale, setScale] = useState("1:50");
  const [threshold, setThreshold] = useState(180);
  const [project, setProject] = useState({
    name: "Sample Shop Layout",
    client: "Demo Client",
    number: "001",
    designer: "DesAIgn and Build",
  });

  const canvasRef = useRef(null);
  const [points, setPoints] = useState([]);
  const [isClosed, setClosed] = useState(false);

  useEffect(() => { draw(); }, [image, points, isClosed, threshold]);

  function onUpload(e){
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result);
    reader.readAsDataURL(file);
  }

  function draw(){
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    ctx.clearRect(0,0,canvas.width,canvas.height);

    if (image){
      const img = new Image();
      img.onload = () => {
        const maxW = canvas.width, maxH = canvas.height;
        let w = img.width, h = img.height;
        const s = Math.min(maxW / w, maxH / h);
        w *= s; h *= s;
        const ox = (maxW - w)/2, oy = (maxH - h)/2;
        ctx.drawImage(img, ox, oy, w, h);
        // threshold to emphasize lines
        const imageData = ctx.getImageData(ox, oy, w, h);
        const d = imageData.data;
        for (let i=0;i<d.length;i+=4){
          const v = 0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2];
          const bin = v < threshold ? 0 : 255;
          d[i]=d[i+1]=d[i+2]=bin;
        }
        ctx.putImageData(imageData, ox, oy);
      };
      img.src = image;
    }

    if (points.length){
      ctx.save();
      ctx.lineWidth = 2; ctx.strokeStyle = "#111"; ctx.fillStyle = "rgba(17,17,17,0.04)";
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i=1;i<points.length;i++) ctx.lineTo(points[i].x, points[i].y);
      if (isClosed) ctx.closePath();
      ctx.stroke();
      if (isClosed) ctx.fill();
      for (const p of points){
        ctx.beginPath(); ctx.arc(p.x,p.y,3,0,Math.PI*2); ctx.fillStyle="#111"; ctx.fill();
      }
      ctx.restore();
    }
  }

  function handleCanvasClick(e){
    if (isClosed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left; const y = e.clientY - rect.top;
    if (points.length >= 3){
      const dx = x - points[0].x, dy = y - points[0].y;
      if (Math.hypot(dx,dy) < 12){ setClosed(true); return; }
    }
    setPoints([...points, {x,y}]);
  }

  async function exportPDF(){
    const A3_W = 1190.55, A3_H = 841.89; // landscape
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([A3_W, A3_H]);
    const { width, height } = page.getSize();
    const margin = 36;
    page.drawRectangle({ x:0, y:0, width, height:40, color: rgb(0.96,0.96,0.96)});
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    page.drawText(`Project: ${project.name}`, { x:16, y:24, size:10, font });
    page.drawText(`Client: ${project.client}`, { x:220, y:24, size:10, font });
    page.drawText(`No: ${project.number}`, { x:420, y:24, size:10, font });
    page.drawText(`Designer: ${project.designer}`, { x:16, y:10, size:9, font });
    page.drawText(`Scale: ${scale}`, { x:220, y:10, size:9, font });

    const mmPerPt = 0.352777778;
    const meterToMm = 1000;
    const scaleMap = { "1:20": 1/20, "1:50": 1/50, "1:100": 1/100, "1:200": 1/200 };
    const s = scaleMap[scale] || 1/50;

    let poly = points.slice();
    let bbox = { minX:0,minY:0,maxX:0,maxY:0 };
    if (poly.length >= 3 && isClosed){
      bbox.minX = Math.min(...poly.map(p=>p.x));
      bbox.maxX = Math.max(...poly.map(p=>p.x));
      bbox.minY = Math.min(...poly.map(p=>p.y));
      bbox.maxY = Math.max(...poly.map(p=>p.y));
    } else {
      poly = [ {x:100,y:100},{x:460,y:100},{x:460,y:320},{x:100,y:320} ];
      bbox = { minX:100, minY:100, maxX:460, maxY:320 };
    }
    const polyW = bbox.maxX - bbox.minX, polyH = bbox.maxY - bbox.minY;
    const assumedWidthMeters = 8;
    const pointsPerMeter = (meterToMm * s) / mmPerPt;
    const targetPaperWidthPts = assumedWidthMeters * pointsPerMeter;
    const scaleFactor = targetPaperWidthPts / polyW;
    const targetHeightPts = polyH * scaleFactor;

    const drawArea = { x: margin, y: margin + 60, w: width - margin*2, h: height - (margin*2 + 100) };
    const dx = drawArea.x + (drawArea.w - targetPaperWidthPts)/2;
    const dy = drawArea.y + (drawArea.h - targetHeightPts)/2;

    page.drawRectangle({ x: drawArea.x, y: drawArea.y, width: drawArea.w, height: drawArea.h, borderWidth: 0.5, borderColor: rgb(0.92,0.92,0.92) });

    for (let i=0;i<poly.length;i++){
      const a = poly[i], b = poly[(i+1)%poly.length];
      const ax = dx + (a.x - bbox.minX) * scaleFactor;
      const ay = dy + (polyH - (a.y - bbox.minY)) * scaleFactor;
      const bx = dx + (b.x - bbox.minX) * scaleFactor;
      const by = dy + (polyH - (b.y - bbox.minY)) * scaleFactor;
      page.drawLine({ start:{x:ax,y:ay}, end:{x:bx,y:by}, thickness: 1.5, color: rgb(0.1,0.1,0.1) });
    }

    const barMeters = 5;
    const barLen = barMeters * pointsPerMeter;
    const bx = dx, by = dy - 24;
    page.drawLine({ start:{x:bx,y:by}, end:{x:bx+barLen,y:by}, thickness:1 });
    page.drawText("0m", { x: bx, y: by - 12, size: 9, font });
    page.drawText(`${barMeters}m`, { x: bx + barLen - 18, y: by - 12, size: 9, font });

    const pdfBytes = await pdf.save();
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `DesAIgn_${project.name.replace(/\\s+/g,'_')}_${scale}.pdf`;
    a.click(); URL.revokeObjectURL(url);
  }

  return (
    <div className="designer">
      <div className="left">
        <h3>Upload Sketch or Photo</h3>
        <input type="file" accept="image/*" onChange={onUpload} />
        <div className="canvasWrap">
          <canvas ref={canvasRef} width={720} height={420} onClick={handleCanvasClick} />
          <div className="hint">Click to add points • Click first point to close • Reset to edit</div>
        </div>
        <div className="controls">
          <label>Threshold</label>
          <input type="range" min="40" max="240" step="10" value={threshold} onChange={e=>setThreshold(parseInt(e.target.value))} />
          <button onClick={()=>{setPoints([]);setClosed(false);}}>Reset Trace</button>
        </div>
      </div>
      <div className="right">
        <h3>Export Options</h3>
        <div className="grid2">
          <div>
            <label>Scale</label>
            <select value={scale} onChange={e=>setScale(e.target.value)}>
              <option>1:20</option>
              <option>1:50</option>
              <option>1:100</option>
              <option>1:200</option>
            </select>
          </div>
          <div>
            <label>Assumed Width (m)</label>
            <input value="8" readOnly />
            <small>(Reference for prototype scaling)</small>
          </div>
        </div>
        <label>Title Block</label>
        <input placeholder="Project Name" value={project.name} onChange={e=>setProject(p=>({...p, name:e.target.value}))} />
        <div className="grid2">
          <input placeholder="Client" value={project.client} onChange={e=>setProject(p=>({...p, client:e.target.value}))} />
          <input placeholder="Project #" value={project.number} onChange={e=>setProject(p=>({...p, number:e.target.value}))} />
        </div>
        <input placeholder="Designer" value={project.designer} onChange={e=>setProject(p=>({...p, designer:e.target.value}))} />
        <button className="primary" onClick={exportPDF}>Export A3 PDF</button>
        <p className="muted">DXF export will be part of the Pro plan.</p>
      </div>
      <style jsx>{`
        .designer{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}
        .left,.right{background:#fff;border:1px solid #e5e5e5;border-radius:16px;padding:16px;box-shadow:0 6px 20px rgba(0,0,0,0.04)}
        h3{margin:0 0 12px 0}
        .canvasWrap{position:relative;border:1px solid #eee;border-radius:12px;overflow:hidden}
        canvas{width:100%;height:auto;background:#fff;cursor:crosshair}
        .hint{position:absolute;left:8px;bottom:8px;background:#fff8;border-radius:8px;padding:4px 8px;font-size:12px}
        .controls{display:flex;gap:12px;align-items:center;margin-top:8px}
        .grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:8px 0}
        input,select,button{padding:10px;border:1px solid #ddd;border-radius:10px}
        button.primary{background:#111;color:#fff;border-color:#111}
        .muted{color:#777;font-size:12px;margin-top:8px}
      `}</style>
    </div>
  );
}
