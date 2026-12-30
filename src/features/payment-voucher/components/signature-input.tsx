'use client';
import { useRef, useState } from 'react';
import { QrCode, RotateCcw, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { Signature } from '../types';

export function SignatureInput({
  value,
  onChange,
  name,
}: {
  value: Signature;
  onChange: (signature: Signature) => void;
  name: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [error, setError] = useState('');
  const [ink, setInk] = useState('#1d4ed8');
  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * 640) / box.width,
      y: ((event.clientY - box.top) * 180) / box.height,
    };
  }
  return (
    <Field>
      <FieldLabel>Tanda tangan {name}</FieldLabel>
      <Tabs
        value={value.method}
        onValueChange={(method) => {
          if (method === 'qr' || method === 'draw' || method === 'upload') {
            onChange({ method });
            setError('');
          }
        }}
      >
        <TabsList
          data-pv-sign=""
          className="w-full mobile:h-11 mobile:[&>button]:text-xs phone:[&_svg]:hidden"
        >
          <TabsTrigger value="qr">
            <QrCode data-icon="inline-start" />
            QR approval
          </TabsTrigger>
          <TabsTrigger value="upload">
            <Upload data-icon="inline-start" />
            Unggah
          </TabsTrigger>
          <TabsTrigger value="draw">Gambar</TabsTrigger>
        </TabsList>
        <TabsContent value="qr">
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-4">
            <QrCode className="size-9 shrink-0 text-primary" />
            <p className="m-0 text-xs leading-relaxed text-muted-foreground">
              QR menautkan bukti persetujuan PIC, peran, waktu, dan versi dokumen setelah disetujui.
            </p>
          </div>
        </TabsContent>
        <TabsContent value="upload">
          <Input
            aria-label="Unggah tanda tangan"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (
                !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
                file.size > 2 * 1024 * 1024
              ) {
                setError('Gunakan PNG, JPG, atau WebP maksimal 2 MB.');
                return;
              }
              const reader = new FileReader();
              reader.onerror = () => setError('Gambar gagal dibuka. Coba file lain.');
              reader.onload = () => {
                if (typeof reader.result !== 'string') return;
                const image = new Image();
                image.onload = () => {
                  const output = document.createElement('canvas');
                  output.width = 640;
                  output.height = 180;
                  const context = output.getContext('2d');
                  if (!context) return;
                  const ratio = Math.min(640 / image.width, 180 / image.height);
                  context.drawImage(
                    image,
                    (640 - image.width * ratio) / 2,
                    (180 - image.height * ratio) / 2,
                    image.width * ratio,
                    image.height * ratio,
                  );
                  onChange({ method: 'upload', image: output.toDataURL('image/png') });
                  setError('');
                };
                image.onerror = () => setError('Gambar tidak dapat dibaca.');
                image.src = reader.result;
              };
              reader.readAsDataURL(file);
            }}
          />
          {value.image && (
            <img
              src={value.image}
              alt="Pratinjau tanda tangan unggahan"
              className="mt-3 h-24 w-full rounded-xl bg-white object-contain"
            />
          )}
        </TabsContent>
        <TabsContent value="draw">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs text-muted-foreground">Warna tinta</span>
            <ToggleGroup
              type="single"
              variant="outline"
              value={ink}
              onValueChange={(color) => {
                if (color) setInk(color);
              }}
              aria-label="Warna tinta tanda tangan"
            >
              {[
                ['Biru', '#1d4ed8'],
                ['Hitam', '#1f2937'],
                ['Merah', '#b91c1c'],
                ['Hijau', '#15803d'],
                ['Ungu', '#7c3aed'],
              ].map(([label, color]) => (
                <ToggleGroupItem
                  key={color}
                  value={color}
                  type="button"
                  className="size-8 p-0"
                  aria-label={'Warna tinta ' + label}
                  title={label}
                >
                  <span
                    className="size-4 rounded-full border border-black/10"
                    style={{ backgroundColor: color }}
                  />
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <canvas
            ref={canvas}
            width={640}
            height={180}
            className="h-32 w-full touch-none rounded-xl border border-border bg-white"
            aria-label="Area gambar tanda tangan"
            onPointerDown={(event) => {
              drawing.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              const context = event.currentTarget.getContext('2d');
              const start = point(event);
              context?.beginPath();
              context?.moveTo(start.x, start.y);
            }}
            onPointerMove={(event) => {
              if (!drawing.current) return;
              const context = event.currentTarget.getContext('2d');
              if (!context) return;
              const next = point(event);
              context.lineWidth = 2.5;
              context.lineCap = 'round';
              context.strokeStyle = ink;
              context.lineTo(next.x, next.y);
              context.stroke();
              onChange({ method: 'draw', image: event.currentTarget.toDataURL('image/png') });
            }}
            onPointerUp={() => {
              drawing.current = false;
            }}
            onPointerCancel={() => {
              drawing.current = false;
            }}
            onLostPointerCapture={() => {
              drawing.current = false;
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => {
              canvas.current?.getContext('2d')?.clearRect(0, 0, 640, 180);
              drawing.current = false;
              onChange({ method: 'draw' });
            }}
          >
            <RotateCcw data-icon="inline-start" />
            Gambar ulang
          </Button>
        </TabsContent>
      </Tabs>
      {error && <FieldDescription role="alert">{error}</FieldDescription>}
    </Field>
  );
}
