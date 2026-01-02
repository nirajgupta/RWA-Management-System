const mongoose = require('mongoose');

const flatSchema = mongoose.Schema(
    {
        societyName: {
            type: String,
            required: true,
            index: true
        },
        towerNumber: {
            type: String,
            required: true,
            validate: {
                validator: function(v) {
                    // Allow towers 1-100
                    const num = parseInt(v);
                    return !isNaN(num) && num >= 1 && num <= 100;
                },
                message: 'Tower number must be between 1 and 100'
            }
        },
        flatNumber: {
            type: String,
            required: true
        },
        flatType: {
            type: String,
            required: true,
            enum: ['1BHK', '2BHK', '3BHK', '4BHK', '5BHK']
        },
        floorNumber: {
            type: String,
            required: true
        },
        area: {
            type: Number,
            required: true
        },
        ownerName: {
            type: String,
            default: ''
        },
        ownerContact: {
            type: String,
            default: ''
        },
        tenantName: {
            type: String,
            default: ''
        },
        tenantContact: {
            type: String,
            default: ''
        },
        status: {
            type: String,
            enum: ['vacant', 'owner', 'tenant'],
            default: 'vacant'
        },
        monthlyRent: {
            type: Number,
            default: 0
        },
        maintenanceCharges: {
            type: Number,
            default: 0
        },
        amenities: [{
            type: String
        }],
        parkingSlot: {
            type: String,
            default: ''
        },
        notes: {
            type: String,
            default: ''
        }
    },
    {
        timestamps: true
    }
);

// Create compound index for unique flats per society
flatSchema.index({ societyName: 1, towerNumber: 1, flatNumber: 1 }, { unique: true });

exports.Flat = mongoose.model("flat", flatSchema);