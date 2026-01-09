const mongoose = require('mongoose');

const tenantHistorySchema = mongoose.Schema({
  societyName: { type: String, required: true, index: true },
  towerNumber: { type: String, required: true },
  flatNumber: { type: String, required: true },
  tenantName: { type: String, required: true },
  tenantContact: { type: String, default: '' },
  fromDate: { type: Date, required: true },
  toDate: { type: Date, default: null },
  changedBy: { type: String, default: '' },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
  deletedBy: { type: String, default: '' }
}, {
  timestamps: true
});

tenantHistorySchema.index({ societyName: 1, towerNumber: 1, flatNumber: 1, fromDate: 1 });

exports.TenantHistory = mongoose.model('tenanthistory', tenantHistorySchema);
