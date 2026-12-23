import { DegenerateQuadError, InvalidInputError, ModelLoadError, QuadscanError } from './errors';
import { Quadscan } from './quadscan';

const v1NamespaceAlias = { Quadscan };
const errorClasses = { QuadscanError, ModelLoadError, InvalidInputError, DegenerateQuadError };

export default Object.assign(Quadscan, v1NamespaceAlias, errorClasses);
