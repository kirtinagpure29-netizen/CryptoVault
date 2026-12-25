import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema(
  {
    vaultFileId: {
      type: String,
      required: true,
      unique: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    storedName: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['Documents', 'Images', 'Archives'],
      default: 'Documents',
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
    encryptedSize: {
      type: Number,
      required: true,
      min: 0,
    },
    fragments: {
      type: Number,
      default: 1,
      min: 1,
    },
    version: {
      type: String,
      default: 'v1.0',
    },
    recoveryEnabled: {
      type: Boolean,
      default: false,
    },
    integrityStatus: {
      type: String,
      enum: ['Verified', 'Tamper Alert'],
      default: 'Verified',
    },
    corruptedFragment: {
      type: String,
      default: null,
    },
    integrityRoot: {
      type: String,
      required: true,
    },
    txHash: {
      type: String,
      required: true,
    },
    driveFileId: {
      type: String,
      required: true,
    },
    driveWebViewLink: {
      type: String,
      default: '',
    },
    uploadedToDrive: {
      type: Boolean,
      default: false,
    },
    ownerId: {
      type: String,
      required: true,
      index: true,
    },
    ownerEmail: {
      type: String,
      required: true,
      index: true,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
    },
    gridFsId: {
      type: String,
      default: '',
    },
    storageProvider: {
      type: String,
      enum: ['local', 'cloud', 'gridfs'],
      default: 'gridfs',
    },
    isEncrypted: {
      type: Boolean,
      default: false,
    },
    encryptionAlgorithm: {
      type: String,
      default: 'AES-256-GCM',
    },
    wrappedOwnerDek: {
      type: String,
      default: '',
    },
    wrappedShareDek: {
      type: String,
      default: '',
    },
    driveSalt: {
      type: String,
      default: '',
    },
    wrappedDriveKey: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const File = mongoose.model('File', fileSchema);

export default File;