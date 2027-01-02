import { Schema, model } from 'mongoose'

const TrackerDeviceSchema = new Schema(
  {
    invite: { type: String },
    session: { type: String },
    expires: { type: Date, required: true },
  },
  {
    collection: 'trackerDevices',
    timestamps: false,
  },
)

TrackerDeviceSchema.index({ expires: 1 }, { expireAfterSeconds: 0 })
TrackerDeviceSchema.index({ session: 1 }, { sparse: true })
TrackerDeviceSchema.index({ invite: 1 }, { sparse: true })

export const TrackerDevice = model('TrackerDevice', TrackerDeviceSchema)
