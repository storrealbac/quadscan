import { CloudOffIcon, PackageIcon, SparklesIcon } from 'lucide-react';
import { Badge } from 'tactui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'tactui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'tactui/table';

const features = [
  {
    title: 'ML-powered',
    desc: 'DocAligner (LCNet-100) ONNX model. Robust to shadows, low contrast, and beige-on-beige docs that defeat classical CV.',
    Icon: SparklesIcon,
  },
  {
    title: 'Tiny',
    desc: '~7 KB gzipped of library code. The WASM runtime (~2 MB compressed) and the 4.5 MB model are fetched lazily on first scan.',
    Icon: PackageIcon,
  },
  {
    title: 'No backend',
    desc: 'Runs in the browser on the WASM backend of onnxruntime-web. Images never leave the page.',
    Icon: CloudOffIcon,
  },
];

const comparison = [
  { feature: 'Approach', q: 'ML (ONNX)', j: 'Canny + contours', o: 'Canny + contours' },
  { feature: 'Library bundle', q: '~7 KB gz', j: '~31 MB', o: '~30 MB' },
  { feature: 'Robust to shadows / low contrast', q: 'yes', j: 'no', o: 'partial' },
  { feature: 'TypeScript', q: 'yes', j: 'no', o: 'yes' },
];

export function Features() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {features.map(({ title, desc, Icon }) => (
        <Card key={title}>
          <CardHeader>
            <span className="icon-well mb-3">
              <Icon />
            </span>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{desc}</CardDescription>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}

export function Comparison() {
  return (
    <Card>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead />
              <TableHead>
                <Badge className="mono">quadscan</Badge>
              </TableHead>
              <TableHead>jscanify</TableHead>
              <TableHead>OpenCV.js</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {comparison.map((row) => (
              <TableRow key={row.feature}>
                <TableCell className="muted">{row.feature}</TableCell>
                <TableCell className="font-medium">{row.q}</TableCell>
                <TableCell className="muted">{row.j}</TableCell>
                <TableCell className="muted">{row.o}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
