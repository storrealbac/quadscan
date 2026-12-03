import { DegenerateQuadError, InvalidInputError, ModelLoadError, QuadscanError } from './errors';
import { Quadscan } from './quadscan';

// The `<script>` build exposes the class itself as `window.Quadscan`, so
// `Quadscan.scan(...)` and `new Quadscan()` work as documented. The error
// classes hang off it, and `Quadscan.Quadscan` keeps the namespace-style
// access of 1.0.0 working.
export default Object.assign(Quadscan, {
  Quadscan,
  QuadscanError,
  ModelLoadError,
  InvalidInputError,
  DegenerateQuadError,
});
