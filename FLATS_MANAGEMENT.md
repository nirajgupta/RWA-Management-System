# Flats Management System Documentation

## Overview
The Flats Management System is a comprehensive module for managing flats in your society. It supports different flat types (1BHK, 2BHK, 3BHK, 4BHK, 5BHK), multiple towers/blocks (1, 2, 3), and provides both individual flat management and bulk import via CSV files.

## Features

### 1. Flat Management
- **Add Individual Flats**: Create new flat entries with detailed information
- **Edit Flats**: Modify existing flat details
- **Delete Flats**: Remove flat records (Admin only)
- **View Flats**: Display all flats organized by tower/block

### 2. Supported Flat Types
- 1BHK (1 Bedroom, Hall, Kitchen)
- 2BHK (2 Bedroom, Hall, Kitchen)
- 3BHK (3 Bedroom, Hall, Kitchen)
- 4BHK (4 Bedroom, Hall, Kitchen)
- 5BHK (5 Bedroom, Hall, Kitchen)

### 3. Tower/Block Support
- Tower/Block 1
- Tower/Block 2
- Tower/Block 3

### 4. Flat Status Management
- **Vacant**: Flat is empty and available
- **Owner**: Flat is occupied by the owner
- **Tenant**: Flat is rented to a tenant

### 5. CSV Import Feature
- Bulk import flats from CSV files
- Handles duplicate prevention
- Validates required fields
- Supports all flat attributes

## Database Schema

### Flat Model Fields
```javascript
{
  societyName: String,        // Required: Society name
  towerNumber: String,        // Required: 1, 2, or 3
  flatNumber: String,         // Required: Flat identifier
  flatType: String,           // Required: 1BHK, 2BHK, 3BHK, 4BHK, 5BHK
  floorNumber: String,        // Required: Floor level
  area: Number,               // Required: Area in square feet
  ownerName: String,          // Optional: Owner's name
  ownerContact: String,       // Optional: Owner's contact
  tenantName: String,         // Optional: Tenant's name
  tenantContact: String,      // Optional: Tenant's contact
  status: String,             // Default: 'vacant'
  monthlyRent: Number,        // Default: 0
  maintenanceCharges: Number, // Default: 0
  amenities: [String],        // Array of amenities
  parkingSlot: String,        // Optional: Parking information
  notes: String               // Optional: Additional notes
}
```

## Usage Guide

### Accessing Flats Management
1. Login to your society management system
2. Click on the "Flats" box on the home page
3. You'll see all flats organized by tower/block

### Adding Individual Flats (Admin Only)
1. Click "Add New Flat" button
2. Fill in the required fields:
   - Tower/Block Number (1, 2, or 3)
   - Flat Number (e.g., 101, A-201, B-305)
   - Flat Type (1BHK, 2BHK, 3BHK, 4BHK, 5BHK)
   - Floor Number (e.g., 1, 2, 3, Ground)
   - Area in square feet
3. Optionally fill in:
   - Owner information (name and contact)
   - Tenant information (name and contact)
   - Financial details (monthly rent, maintenance charges)
   - Parking slot information
   - Amenities (separate multiple with commas)
   - Additional notes
4. Click "Add Flat" to save

### Editing Flats (Admin Only)
1. Click "Edit" button next to any flat
2. Modify the required information
3. Click "Update Flat" to save changes

### CSV Import (Admin Only)
1. Prepare your CSV file with the following columns:
   ```
   towernumber, flatnumber, flattype, floornumber, area, ownername, 
   ownercontact, tenantname, tenantcontact, status, monthlyrent, 
   maintenancecharges, parkingslot, notes
   ```
2. Only the first 5 columns are required:
   - towernumber
   - flatnumber
   - flattype
   - floornumber
   - area
3. Click "Choose File" and select your CSV file
4. Click "Import CSV" to upload and process

## CSV File Format

### Required Columns
- **towernumber**: 1, 2, or 3
- **flatnumber**: Flat identifier (e.g., 101, A-201)
- **flattype**: 1BHK, 2BHK, 3BHK, 4BHK, or 5BHK
- **floornumber**: Floor level (e.g., 1, 2, 3, Ground)
- **area**: Area in square feet (numeric)

### Optional Columns
- **ownername**: Owner's full name
- **ownercontact**: Owner's phone number
- **tenantname**: Tenant's full name
- **tenantcontact**: Tenant's phone number
- **status**: vacant, owner, or tenant (default: vacant)
- **monthlyrent**: Monthly rent amount (default: 0)
- **maintenancecharges**: Monthly maintenance charges (default: 0)
- **parkingslot**: Parking slot information
- **notes**: Additional notes

### Sample CSV Content
```csv
towernumber,flatnumber,flattype,floornumber,area,ownername,ownercontact,tenantname,tenantcontact,status,monthlyrent,maintenancecharges,parkingslot,notes
1,101,1BHK,1,650,John Doe,9876543210,,,owner,0,1500,P-101,Corner flat with good ventilation
1,102,2BHK,1,850,Jane Smith,9876543211,,,owner,0,2000,P-102,Balcony facing garden
2,201,2BHK,2,900,Mike Johnson,9876543212,,,tenant,25000,2000,P-201,Recently renovated
```

## Security Features
- **Admin-Only Operations**: Adding, editing, and deleting flats requires admin privileges
- **Society Isolation**: Users can only manage flats from their own society
- **Input Validation**: All forms validate required fields and data types
- **Duplicate Prevention**: CSV import skips duplicate flats automatically

## User Interface Features
- **Responsive Design**: Works on desktop and mobile devices
- **Organized Display**: Flats are grouped by tower/block for easy navigation
- **Status Indicators**: Color-coded badges for flat status (vacant/owner/tenant)
- **Interactive Forms**: Smart forms that adapt based on flat status
- **Real-time Feedback**: Form validation and success/error messages

## API Routes

### GET Routes
- `/flats` - Display all flats for the user's society
- `/addFlat` - Show add new flat form (Admin only)
- `/editFlat/:id` - Show edit flat form (Admin only)

### POST Routes
- `/addFlat` - Create new flat (Admin only)
- `/editFlat/:id` - Update flat information (Admin only)
- `/deleteFlat/:id` - Delete flat (Admin only)
- `/importFlats` - Import flats from CSV file (Admin only)

## Installation Notes
- The system requires `csv-parser` and `multer` npm packages
- These have been automatically installed in your project
- Make sure your MongoDB database is accessible

## Troubleshooting

### Common Issues
1. **CSV Import Fails**: Ensure your CSV file has the correct column headers
2. **Duplicate Flats**: The system automatically skips duplicate flat combinations
3. **Permission Denied**: Only admin users can add/edit/delete flats
4. **File Upload Issues**: CSV files must be under 5MB in size

### Error Messages
- "Only CSV files are allowed" - File must have .csv extension
- "Server error" - Check server logs for detailed error information
- "Duplicate flat" - Flat with same tower and number already exists

## Future Enhancements
- Search and filter functionality
- Export flats to PDF/Excel
- Bulk edit capabilities
- Integration with billing system
- Maintenance request tracking per flat
- Visitor management per flat

## Support
For technical support or feature requests, please contact your system administrator.