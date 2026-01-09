const mongoose = require('mongoose');

const tenantHistoryAuditSchema = mongoose.Schema({
  societyName: { type: String, required: true, index: true },
  towerNumber: { type: String, required: true },
  flatNumber: { type: String, required: true },
  historyId: { type: mongoose.Schema.Types.ObjectId, ref: 'tenanthistory' },
  action: { type: String, enum: ['create', 'update', 'delete'], required: true },
  payload: { type: mongoose.Schema.Types.Mixed },
  performedBy: { type: String, default: '' }
}, {
  timestamps: true
});

tenantHistoryAuditSchema.index({ societyName: 1, towerNumber: 1, flatNumber: 1, createdAt: -1 });

exports.TenantHistoryAudit = mongoose.model('tenanthistoryaudit', tenantHistoryAuditSchema);
