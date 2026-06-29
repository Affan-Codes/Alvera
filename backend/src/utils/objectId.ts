import { Types } from 'mongoose';
import { ValidationError } from './errors.js';

export function toObjectId(value: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(value)) {
    throw new ValidationError('Invalid MongoDB ObjectId', { value });
  }
  return new Types.ObjectId(value);
}
