const express = require('express');
const bodyParser = require('body-parser');
const dotenv = require('dotenv')
const _ = require('lodash');
const csv = require('csv-parser');
const multer = require('multer');
const session = require('express-session');
const passport = require('passport');
const MongoStore = require('connect-mongo');
const user_collection = require("./models/userModel");
const society_collection = require("./models/societyModel");
const visit_collection = require("./models/visitModel");
const flat_collection = require("./models/flatModel");
const db = require(__dirname+'/config/db');
const date = require(__dirname+'/date/date');

// Access environment variables
dotenv.config();
const stripe = require('stripe')(process.env.SECRET_KEY);
const app = express()
app.set('view engine','ejs');
app.use(express.static('public'));
// Middleware to handle HTTP post requests
app.use(express.urlencoded({extended: true}));
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret === '0cfbc1d372a19124857c1c45e43e8174fbd15dc118ccdce386e781e7cbffaf1014ed76578791fccbb12a15384fbc376809f4bfd3e08ae4521e1265e8451cdfa7') {
  // Generate a secure random secret and persist to .env for developer convenience
  sessionSecret = crypto.randomBytes(64).toString('hex');
  console.warn('⚠️ SESSION_SECRET was missing or placeholder; generated a new secret for development and writing it to .env. Replace it with a secure value in production.');
  try {
    const envPath = path.join(__dirname, '.env');
    let envContent = '';
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf8');
      if (/^SESSION_SECRET=/m.test(envContent)) {
        envContent = envContent.replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET=${sessionSecret}`);
      } else {
        if (envContent.length && !envContent.endsWith('\n')) envContent += '\n';
        envContent += `SESSION_SECRET=${sessionSecret}\n`;
      }
    } else {
      envContent = `SESSION_SECRET=${sessionSecret}\n`;
    }
    fs.writeFileSync(envPath, envContent, {encoding:'utf8'});
    console.log('Wrote new SESSION_SECRET to .env');
  } catch (e) {
    console.error('Failed to write SESSION_SECRET to .env:', e);
  }
}
app.use(
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: process.env.MONGO_URI,
      collectionName: "sessions",
    }),
    proxy: true,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 24 * 60 * 60 * 1000,
    },
  })
);
app.use(passport.initialize());
app.use(passport.session());

// Configure multer for file uploads
const upload = multer({ 
  dest: 'uploads/',
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  }
});

db.connectDB()

app.get("/", async (req,res) => {
	// Track page visits + users & societies registered
	try {
        let pageVisit = await visit_collection.Visit.findOne();
        if(!pageVisit) {
            pageVisit = new visit_collection.Visit({
                count: 0
            });
        }
        if (process.env.NODE_ENV === 'production') {
            pageVisit.count += 1;
        }
        await pageVisit.save();
        
        const societies = await society_collection.Society.find();
        const cities = societies.map(society => society.societyAddress.city.toLowerCase());
        const cityCount = new Set(cities).size;
        
        const foundUser = await user_collection.User.find();
        
        res.render("index", {
            city: cityCount,
            society: societies.length,
            user: foundUser.length,
            visit: pageVisit.count
        });
    } catch(err) {
        console.error(err);
        res.status(500).send("Server error");
    }
});

app.get("/login", (req,res) => {
	res.render("login");
});

app.get("/signup", (req,res) => {
    society_collection.Society.find()
        .then(societies => {
            res.render("signup", {societies});
        })
        .catch(err => {
            console.error(err);
            res.status(500).send("Server error");
        });
});

app.get("/register", (req,res) => {
	res.render("register");
});

app.get("/home", (req,res) => { console.log(req.user);
	if(req.isAuthenticated()){
		// Conditionally render home as3ec2cQ @rCDQA per user validation status
		if(req.user.validation=='approved'){
			res.render("home");
		} else if(req.user.validation=='applied') {
			res.render("homeStandby",{
				icon: 'fa-user-clock',
				title: 'Account pending for approval',
				content: 'Your account will be active as soon as it is approved by your community.'+
                'It usually takes 1-2 days for approval. If it is taking longer to get approval, ' +
                'contact your society admin.'
			});
		} else {
			res.render("homeStandby",{
				icon: 'fa-user-lock',
				title: 'Account approval declined',
				content: 'Your account registration has been declined. '+
                'Please contact the society administrator for more details.' +
				'You can edit the request and apply again.'
			});
		}
	} else {
		res.redirect("/login");
	}
});

app.get("/newRequest", (req,res) => {
    if(req.isAuthenticated() && req.user.validation!='approved'){
        society_collection.Society.find()
            .then(societies => {
                res.render("signupEdit", {user: req.user, societies});
            })
            .catch(err => {
                console.error(err);
                res.status(500).send("Server error");
            });
    } else {
        res.redirect("/home");
    }
})

app.get("/logout", (req,res) => {
	req.logout(function() {
        res.redirect("/")
    });
})

app.get("/loginFailure", (req,res) => {
	const failureMessage = "Sorry, entered password was incorrect, Please double-check.";
	const hrefLink = "/login";
	const secondaryMessage = "Account not created?";
	const hrefSecondaryLink = "/signup";
	const secondaryButton = "Create Account";
	res.render("failure",{
		message:failureMessage,
		href:hrefLink,
		messageSecondary:secondaryMessage,
		hrefSecondary:hrefSecondaryLink,
		buttonSecondary:secondaryButton
	})
});

app.get("/residents", async (req,res) => {
    if(req.isAuthenticated() && req.user.validation=='approved'){
        try {
            const userSocietyName = req.user.societyName;
            
            const allSocietyUsers = await user_collection.User.find({
              societyName: userSocietyName,
            });

            const foundUsers = [];
            const foundAppliedUsers = [];

            allSocietyUsers.forEach((user) => {
              if (user.validation === "approved") {
                foundUsers.push(user);
              } else if (user.validation === "applied") {
                foundAppliedUsers.push(user);
              }
            });
            
            res.render("residents", {
                societyResidents: foundUsers,
                appliedResidents: foundAppliedUsers,
                societyName: userSocietyName,
                isAdmin: req.user.isAdmin
            });
        } catch(err) {
            console.error(err);
            res.status(500).send("Server error");
        }
    } else {
        res.redirect("/login");
    }
})

app.get("/noticeboard", (req,res) => {
    if(req.isAuthenticated() && req.user.validation=='approved'){
        society_collection.Society.findOne(
          { societyName: req.user.societyName },
          { noticeboard: 1 }
        )
          .then((foundSociety) => {
            if (foundSociety) {
              // Check if no notice is present
              if (
                !foundSociety.noticeboard ||
                !foundSociety.noticeboard.length
              ) {
                foundSociety.noticeboard = [
                  {
                    subject:
                      "Access all important announcements, notices and circulars here.",
                  },
                ];
              }
              res.render("noticeboard", {
                notices: foundSociety.noticeboard,
                isAdmin: req.user.isAdmin,
              });
            }
          })
          .catch((err) => {
            console.error(err);
            res.status(500).send("Server error");
          });
    } else {
        res.redirect("/login");
    }
})

app.get("/notice", (req,res) => {
	if(req.isAuthenticated() && req.user.isAdmin){
		res.render("notice");
	} else {
		res.redirect("/login");
	}
})

app.get("/bill", async (req,res) => {
    if(req.isAuthenticated() && req.user.validation=='approved'){
        try {
            const foundUser = await user_collection.User.findById(req.user.id);
            const foundSociety = await society_collection.Society.findOne({societyName: foundUser.societyName});
            
            const dateToday = new Date();
            // Payment required for total number of months
            let totalMonth = 0;
            // If lastPayment doesn't exist
            let dateFrom = foundUser.createdAt;
            // If lastPayment exists
            if(foundUser.lastPayment.date){
                dateFrom = foundUser.lastPayment.date;
                totalMonth = date.monthDiff(dateFrom,dateToday);
            }
            else {
                // Add an extra month, as users joining date month payment's also pending
                totalMonth = date.monthDiff(dateFrom,dateToday) + 1;
            }
            
            // Calculate monthly bill of society maintenance
            const monthlyTotal = Object.values(foundSociety.maintenanceBill)
                .filter(ele => typeof(ele)=='number')
                .reduce((sum,ele) => sum+ele, 0);
                
            let credit = 0;
            let due = 0;
            if(totalMonth==0){
                // Calculate credit balance
                credit = monthlyTotal;
            }
            else if(totalMonth>1){
                // Calculate pending due
                due = (totalMonth-1)*monthlyTotal;
            }
            const totalAmount = monthlyTotal + due - credit;
            
            // Fetch validated society residents for admin features
            const foundUsers = await user_collection.User.find({
                $and: [
                    {"societyName": req.user.societyName},
                    {"validation": "approved"}
                ]
            });
            
            // Update amount to be paid on respective user collection
            foundUser.makePayment = totalAmount;
            await foundUser.save();
            
            res.render("bill", {
                resident: foundUser,
                society: foundSociety,
                totalAmount: totalAmount,
                pendingDue: due,
                creditBalance: credit,
                monthName: date.month,
                date: date.today,
                year: date.year,
                receipt: foundUser.lastPayment,
                societyResidents: foundUsers,
                monthlyTotal: monthlyTotal
            });
        } catch(err) {
            console.error(err);
            res.status(500).send("Server error");
        }
    } else {
        res.redirect("/login");
    }
})

app.get("/editBill", (req,res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        society_collection.Society.findOne(
            {societyName: req.user.societyName},
            {maintenanceBill: 1}
        )
            .then(foundSociety => {
                if(foundSociety){
                    res.render("editBill", {maintenanceBill: foundSociety.maintenanceBill});
                }
            })
            .catch(err => {
                console.error(err);
                res.status(500).send("Server error");
            });
    } else {
        res.redirect("/login");
    }
})

app.get("/helpdesk",(req,res) => {
    if(req.isAuthenticated() && req.user.validation=='approved') {
        // Conditionally render user/admin helpdesk
        if(req.user.isAdmin) {
            user_collection.User.find({
                $and: [
                    {"societyName": req.user.societyName}, 
                    {"validation": "approved"}
                ]
            })
                .then(foundUsers => {
                    res.render("helpdeskAdmin", {users: foundUsers});
                })
                .catch(err => {
                    console.error(err);
                    res.status(500).send("Server error");
                });
        } else {
            // Check if no complaint is present
            if(!req.user.complaints.length){
                req.user.complaints = [{
                    'category': 'You have not raised any complaint',
                    'description': 'You can raise complaints and track their resolution by facility manager.'
                }];
            }
            res.render("helpdesk", {complaints: req.user.complaints});
        }
    } else {
        res.redirect("/login");
    }
})

app.get("/complaint",(req,res) => {
	if(req.isAuthenticated() && req.user.validation=='approved'){
		res.render("complaint");
	} else {
		res.redirect("/login");
	}
})

app.get("/contacts",(req,res) => {
    if(req.isAuthenticated() && req.user.validation=='approved'){
        const userSocietyName = req.user.societyName;
        society_collection.Society.findOne(
            {"societyName": userSocietyName},
            {emergencyContacts: 1}
        )
            .then(foundSociety => {
                if(foundSociety){
                    res.render("contacts", {contact: foundSociety.emergencyContacts, isAdmin: req.user.isAdmin});
                }
            })
            .catch(err => {
                console.error(err);
                res.status(500).send("Server error");
            });
    } else {
        res.redirect("/login");
    }
})

app.get("/editContacts",(req,res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        society_collection.Society.findOne(
            {societyName: req.user.societyName},
            {emergencyContacts: 1}
        )
            .then(foundSociety => {
                if(foundSociety){
                    res.render("editContacts", {contact: foundSociety.emergencyContacts});
                }
            })
            .catch(err => {
                console.error(err);
                res.status(500).send("Server error");
            });
    } else {
        res.redirect("/login");
    }
})

app.get("/profile", (req,res) => {
    if(req.isAuthenticated() && req.user.validation=='approved'){
        user_collection.User.findById(req.user.id)
            .then(foundUser => {
                if(foundUser){
                    return society_collection.Society.findOne({societyName: foundUser.societyName})
                        .then(foundSociety => {
                            res.render("profile", {resident: foundUser, society: foundSociety});
                        });
                }
            })
            .catch(err => {
                console.error(err);
                res.status(500).send("Server error");
            });
    } else {
        res.redirect("/login");
    }
})

// Flats Management Routes
app.get("/flats", async (req,res) => {
    if(req.isAuthenticated() && req.user.validation=='approved'){
        try {
            const userSocietyName = req.user.societyName;
            const flats = await flat_collection.Flat.find({ societyName: userSocietyName }).sort({ towerNumber: 1, flatNumber: 1 });
            
            // Group flats by tower for better organization
            const towers = {};
            flats.forEach(flat => {
                if (!towers[flat.towerNumber]) {
                    towers[flat.towerNumber] = [];
                }
                towers[flat.towerNumber].push(flat);
            });
            
            res.render("flats", { 
                flats: flats,
                towers: towers,
                isAdmin: req.user.isAdmin
            });
        } catch(err) {
            console.error(err);
            res.status(500).send("Server error");
        }
    } else {
        res.redirect("/login");
    }
})

app.get("/addFlat", (req,res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        res.render("addFlat", { isAdmin: req.user.isAdmin });
    } else {
        res.redirect("/login");
    }
})

app.get("/editFlat/:id", async (req,res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        try {
            const flat = await flat_collection.Flat.findById(req.params.id);
            if(flat && flat.societyName === req.user.societyName){
                res.render("editFlat", { flat: flat, isAdmin: req.user.isAdmin });
            } else {
                console.log(`Flat not found or access denied for ID: ${req.params.id}`);
                res.redirect("/flats");
            }
        } catch(err) {
            console.error(`Error in editFlat route: ${err.message}`);
            res.status(500).send("Server error");
        }
    } else {
        res.redirect("/login");
    }
})

app.post("/addFlat", async (req,res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        try {
            // Check duplicate flat number within same tower and society
            const duplicate = await flat_collection.Flat.findOne({
                societyName: req.user.societyName,
                towerNumber: req.body.towerNumber,
                flatNumber: req.body.flatNumber
            });

            if(duplicate){
                // Render form with entered values and an error message
                return res.render('addFlat', { formData: req.body, error: 'Flat number already exists in this tower.', isAdmin: req.user.isAdmin });
            }

            const flatData = {
                societyName: req.user.societyName,
                towerNumber: req.body.towerNumber,
                flatNumber: req.body.flatNumber,
                flatType: req.body.flatType,
                floorNumber: req.body.floorNumber,
                area: parseFloat(req.body.area),
                ownerName: req.body.ownerName,
                ownerContact: req.body.ownerContact,
                tenantName: req.body.tenantName,
                tenantContact: req.body.tenantContact,
                status: req.body.status,
                monthlyRent: parseFloat(req.body.monthlyRent) || 0,
                maintenanceCharges: parseFloat(req.body.maintenanceCharges) || 0,
                amenities: req.body.amenities ? req.body.amenities.split(',').map(a => a.trim()) : [],
                parkingSlot: req.body.parkingSlot,
                notes: req.body.notes
            };
            
            const flat = new flat_collection.Flat(flatData);
            await flat.save();
            res.redirect("/flats");
        } catch(err) {
            console.error(err);
            res.status(500).send("Server error");
        }
    } else {
        res.redirect("/login");
    }
})

app.post("/editFlat/:id", async (req,res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        try {
            // Check duplicate flat number within same tower and society (exclude current flat)
            const duplicate = await flat_collection.Flat.findOne({
                societyName: req.user.societyName,
                towerNumber: req.body.towerNumber,
                flatNumber: req.body.flatNumber,
                _id: { $ne: req.params.id }
            });

            if(duplicate){
                // Re-render edit form with entered values and error message
                const formData = Object.assign({}, req.body, { _id: req.params.id });
                return res.render('editFlat', { flat: formData, error: 'Flat number already exists in this tower.', isAdmin: req.user.isAdmin });
            }

            const flatData = {
                towerNumber: req.body.towerNumber,
                flatNumber: req.body.flatNumber,
                flatType: req.body.flatType,
                floorNumber: req.body.floorNumber,
                area: parseFloat(req.body.area),
                ownerName: req.body.ownerName,
                ownerContact: req.body.ownerContact,
                tenantName: req.body.tenantName,
                tenantContact: req.body.tenantContact,
                status: req.body.status,
                monthlyRent: parseFloat(req.body.monthlyRent) || 0,
                maintenanceCharges: parseFloat(req.body.maintenanceCharges) || 0,
                amenities: req.body.amenities ? req.body.amenities.split(',').map(a => a.trim()) : [],
                parkingSlot: req.body.parkingSlot,
                notes: req.body.notes
            };
            
            await flat_collection.Flat.findOneAndUpdate(
                { _id: req.params.id, societyName: req.user.societyName },
                flatData
            );
            res.redirect("/flats");
        } catch(err) {
            console.error(err);
            res.status(500).send("Server error");
        }
    } else {
        res.redirect("/login");
    }
})

app.post("/deleteFlat/:id", async (req,res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        try {
            const result = await flat_collection.Flat.findOneAndDelete({
                _id: req.params.id,
                societyName: req.user.societyName
            });
            if(result) {
                console.log(`Flat deleted successfully: ${req.params.id}`);
            } else {
                console.log(`Flat not found or access denied for deletion: ${req.params.id}`);
            }
            res.redirect("/flats");
        } catch(err) {
            console.error(`Error in deleteFlat route: ${err.message}`);
            res.status(500).send("Server error");
        }
    } else {
        res.redirect("/login");
    }
})

// CSV Import for Flats
app.post("/importFlats", upload.single('csvFile'), async (req,res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        if(!req.file){
            return res.redirect("/flats");
        }
        
        try {
            const results = [];
            const fs = require('fs');
            const path = require('path');
            
            // Read and parse CSV file
            const csvData = fs.readFileSync(req.file.path, 'utf8');
            const lines = csvData.split('\n').filter(line => line.trim());
            
            // Parse header
            const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
            
            // Process each data row
            for(let i = 1; i < lines.length; i++){
                const values = lines[i].split(',');
                if(values.length >= headers.length){
                    const flatData = {};
                    headers.forEach((header, index) => {
                        flatData[header] = values[index] ? values[index].trim() : '';
                    });
                    
                    // Validate required fields
                    if(flatData.towernumber && flatData.flatnumber && flatData.flattype && flatData.floornumber && flatData.area){
                        const flat = new flat_collection.Flat({
                            societyName: req.user.societyName,
                            towerNumber: flatData.towernumber,
                            flatNumber: flatData.flatnumber,
                            flatType: flatData.flattype.toUpperCase(),
                            floorNumber: flatData.floornumber,
                            area: parseFloat(flatData.area),
                            ownerName: flatData.ownername || '',
                            ownerContact: flatData.ownercontact || '',
                            tenantName: flatData.tenantname || '',
                            tenantContact: flatData.tenantcontact || '',
                            status: flatData.status || 'vacant',
                            monthlyRent: parseFloat(flatData.monthlyrent) || 0,
                            maintenanceCharges: parseFloat(flatData.maintenancecharges) || 0,
                            parkingSlot: flatData.parkingslot || '',
                            notes: flatData.notes || ''
                        });
                        
                        try {
                            await flat.save();
                        } catch(saveErr) {
                            console.log(`Skipping duplicate flat: ${flatData.flatnumber} in tower ${flatData.towernumber}`);
                        }
                    }
                }
            }
            
            // Clean up uploaded file
            fs.unlinkSync(req.file.path);
            
            res.redirect("/flats");
        } catch(err) {
            console.error(err);
            res.status(500).send("Server error");
        }
    } else {
        res.redirect("/login");
    }
})

app.get('/sample_flats.csv', (req, res) => {
    const path = require('path');
    const file = path.join(__dirname, 'sample_flats.csv');
    res.download(file, 'sample_flats.csv', err => {
        if(err){
            console.error('Error sending sample CSV:', err);
            res.status(404).send('Sample CSV not found');
        }
    });
});

app.get('/sample_flats_extended.csv', (req, res) => {
    const path = require('path');
    const file = path.join(__dirname, 'sample_flats_extended.csv');
    res.download(file, 'sample_flats_extended.csv', err => {
        if(err){
            console.error('Error sending extended sample CSV:', err);
            res.status(404).send('Sample CSV not found');
        }
    });
});

// API to check duplicate flat within a tower. Requires admin auth.
app.get('/checkFlat', async (req, res) => {
    if(req.isAuthenticated() && req.user.isAdmin){
        const towerNumber = req.query.towerNumber;
        const flatNumber = req.query.flatNumber;
        const excludeId = req.query.excludeId;
        if(!towerNumber || !flatNumber){
            return res.json({ exists: false });
        }
        try{
            const query = { societyName: req.user.societyName, towerNumber: towerNumber, flatNumber: flatNumber };
            if(excludeId){ query._id = { $ne: excludeId }; }
            const found = await flat_collection.Flat.findOne(query);
            res.json({ exists: !!found });
        } catch(err){
            console.error(err);
            res.json({ exists: false });
        }
    } else {
        res.status(403).json({ error: 'Unauthorized' });
    }
});

app.get("/editProfile", (req,res) => {
    if(req.isAuthenticated() && req.user.validation=='approved'){
        user_collection.User.findById(req.user.id)
            .then(foundUser => {
                if(foundUser){
                    return society_collection.Society.findOne({societyName: foundUser.societyName})
                        .then(foundSociety => {
                            res.render("editProfile", {resident: foundUser, society: foundSociety});
                        });
                }
            })
            .catch(err => {
                console.error(err);
                res.status(500).send("Server error");
            });
    } else {
        res.redirect("/login");
    }
})

app.get('/success', async (req, res) => {
    try {
        const session = await stripe.checkout.sessions.retrieve(req.query.session_id);
        const customer = await stripe.customers.retrieve(session.customer);
        
        const foundUser = await user_collection.User.findOne({_id: req.user.id});
        foundUser.lastPayment.date = new Date(customer.created*1000);
        foundUser.lastPayment.amount = session.amount_total/100;
        foundUser.lastPayment.invoice = customer.invoice_prefix;
        
        await foundUser.save();
        
        const transactionDate = new Date(customer.created*1000).toLocaleString().split(', ')[0];
        res.render("success", {
            invoice: customer.invoice_prefix,
            amount: session.amount_total/100,
            date: transactionDate
        });
    } catch(err) {
        console.error(err);
        res.status(500).send("Server error");
    }
});

app.post('/checkout-session', async (req, res) => {
	const session = await stripe.checkout.sessions.create({
	  payment_method_types: ['card'],
	  line_items: [
		{
		  price_data: {
			currency: 'inr',
			product_data: {
			  name: req.user.societyName,
			  images: ['https://www.flaticon.com/svg/vstatic/svg/3800/3800518.svg?token=exp=1615226542~hmac=7b5bcc7eceab928716515ebf044f16cd'],
			},
			unit_amount: req.user.makePayment*100,
		  },
		  quantity: 1,
		},
	  ],
	  mode: 'payment',
	//   success_url: "http://localhost:3000/success?session_id={CHECKOUT_SESSION_ID}",
	//   cancel_url: "http://localhost:3000/bill",
	  success_url: "https://esociety-fdbd.onrender.com/success?session_id={CHECKOUT_SESSION_ID}",
	  cancel_url: "https://esociety-fdbd.onrender.com/bill",
	});
  
	res.json({ id: session.id });
  });

  app.post("/approveResident",(req,res) => {
	const user_id = Object.keys(req.body.validate)[0]
	const validate_state = Object.values(req.body.validate)[0]
	user_collection.User.updateOne(
		{_id:user_id},
		{ $set: {
			validation: validate_state
		}}
	).then(() => res.redirect("/residents"))
})

app.post("/complaint", (req,res) => {
    user_collection.User.findById(req.user.id)
        .then(foundUser => {
            if(foundUser){
                const complaint = {
                    'date': date.dateString,
                    'category': req.body.category,
                    'type': req.body.type,
                    'description': req.body.description,
                    'status': 'open'
                };
                foundUser.complaints.push(complaint);
                return foundUser.save()
                    .then(() => {
                        res.redirect("/helpdesk");
                    });
            }
        })
        .catch(err => {
            console.error(err);
            res.status(500).send("Server error");
        });
})

app.post("/closeTicket", (req,res) => {
    const user_id = Object.keys(req.body.ticket)[0];
    const ticket_index = Object.values(req.body.ticket)[0];
    const ticket = 'complaints.'+ticket_index;
    
    // Find user for fetching ticket data
    user_collection.User.findById(user_id)
        .then(foundUser => {
            if(foundUser){
                return user_collection.User.updateOne(
                    {_id: user_id},
                    { $set: {
                        [ticket]: {
                            status: 'close',
                            'date': foundUser.complaints[ticket_index].date,
                            'category': foundUser.complaints[ticket_index].category,
                            'type': foundUser.complaints[ticket_index].type,
                            'description': foundUser.complaints[ticket_index].description
                        }
                    }}
                )
                    .then(() => {
                        res.redirect("/helpdesk");
                    });
            }
        })
        .catch(err => {
            console.error(err);
            res.status(500).send("Server error");
        });
});

app.post("/notice", (req,res) => {
    society_collection.Society.findOne({societyName: req.user.societyName})
        .then(foundSociety => {
            if(foundSociety){
                const notice = {
                    'date': date.dateString,
                    'subject': req.body.subject,
                    'details': req.body.details
                };
                foundSociety.noticeboard.push(notice);
                return foundSociety.save()
                    .then(() => {
                        res.redirect("/noticeboard");
                    });
            }
        })
        .catch(err => {
            console.error(err);
            res.status(500).send("Server error");
        });
});

app.post("/editBill", (req,res) => {
    society_collection.Society.updateOne(
        {societyName: req.user.societyName},
        { $set: {
            maintenanceBill: {
                societyCharges: req.body.societyCharges,
                repairsAndMaintenance: req.body.repairsAndMaintenance,
                sinkingFund: req.body.sinkingFund,
                waterCharges: req.body.waterCharges,
                insuranceCharges: req.body.insuranceCharges,
                parkingCharges: req.body.parkingCharges
            }
        }}
    )
        .then(() => {
            res.redirect("/bill");
        })
        .catch(err => {
            console.error(err);
            res.status(500).send("Server error");
        });
});

app.post("/editContacts", (req,res) => {
    society_collection.Society.updateOne(
        {societyName: req.user.societyName},
        { $set: {
            emergencyContacts: {
                plumbingService: req.body.plumbingService,
                medicineShop: req.body.medicineShop,
                ambulance: req.body.ambulance,
                doctor: req.body.doctor,
                fireStation: req.body.fireStation,
                guard: req.body.guard,
                policeStation: req.body.policeStation
            }
        }}
    )
        .then(() => {
            res.redirect("/contacts");
        })
        .catch(err => {
            console.error(err);
            res.status(500).send("Server error");
        });
});

app.post("/editProfile", (req,res) => {
    user_collection.User.updateOne(
        {_id: req.user.id},
        { $set: { 
            firstName: req.body.firstName,
            lastName: req.body.lastName,
            phoneNumber: req.body.phoneNumber,
            flatNumber: req.body.flatNumber
        }}
    )
        .then(() => {
            // Update society data if any ~admin
            if(req.body.address){
                return society_collection.Society.updateOne(
                    {admin: req.user.username},
                    { $set: { 
                        societyAddress: {
                            address: req.body.address,
                            city: req.body.city,
                            district: req.body.district,
                            postalCode: req.body.postalCode
                        }
                    }}
                )
                    .then(() => {
                        res.redirect("/profile");
                    });
            } else {
                res.redirect("/profile");
            }
        })
        .catch(err => {
            console.error(err);
            res.status(500).send("Server error");
        });
});

app.post("/newRequest", (req,res) => {
    // Submit new signup only if society exists
    society_collection.Society.findOne({societyName: req.body.societyName})
        .then(foundSociety => {
            if(foundSociety){
                return user_collection.User.updateOne(
                    {_id: req.user.id},
                    { $set: {
                        firstName: req.body.firstName,
                        lastName: req.body.lastName,
                        phoneNumber: req.body.phoneNumber,
                        societyName: req.body.societyName,
                        flatNumber: req.body.flatNumber,
                        validation: 'applied'
                    }}
                )
                    .then(() => {
                        res.redirect("/home");
                    });
            } else {
                const failureMessage = "Sorry, society is not registered, Please double-check society name.";
                const hrefLink = "/newRequest";
                const secondaryMessage = "Account not created?";
                const hrefSecondaryLink = "/signup";
                const secondaryButton = "Create Account";
                res.render("failure", {
                    message: failureMessage,
                    href: hrefLink,
                    messageSecondary: secondaryMessage,
                    hrefSecondary: hrefSecondaryLink,
                    buttonSecondary: secondaryButton
                });
            }
        })
        .catch(err => {
            console.error(err);
            res.status(500).send("Server error");
        });
});

app.post("/signup", async (req,res) => {
    try {
        // Signup only if society is created
        const foundSociety = await society_collection.Society.findOne({societyName: req.body.societyName});
        
        if(foundSociety) {
            const user = await user_collection.User.register(
                {
                    username: req.body.username,
                    societyName: req.body.societyName,
                    flatNumber: req.body.flatNumber,
                    firstName: req.body.firstName,
                    lastName: req.body.lastName,
                    phoneNumber: req.body.phoneNumber
                },
                req.body.password
            );

            await new Promise((resolve, reject) => {
                req.login(user, (err) => {
                    if (err) return reject(err);
                    resolve();
                });
            });
            
            res.redirect("/home");
        } else {
            const failureMessage = "Sorry, society is not registered, Please double-check society name.";
            const hrefLink = "/signup";
            const secondaryMessage = "Society not registered?";
            const hrefSecondaryLink = "/register";
            const secondaryButton = "Register Society";
            res.render("failure", {
                message: failureMessage,
                href: hrefLink,
                messageSecondary: secondaryMessage,
                hrefSecondary: hrefSecondaryLink,
                buttonSecondary: secondaryButton
            });
        }
    } catch(err) {
        console.error(err);
        const failureMessage = "Sorry, this email address is not available. Please choose a different address.";
        const hrefLink = "/signup";
        const secondaryMessage = "Society not registered?";
        const hrefSecondaryLink = "/register";
        const secondaryButton = "Register Society";
        res.render("failure", {
            message: failureMessage,
            href: hrefLink,
            messageSecondary: secondaryMessage,
            hrefSecondary: hrefSecondaryLink,
            buttonSecondary: secondaryButton
        });
    }
});

app.post("/register", async (req,res) => {
    try {
        // Signup only if society not registered
        const existingSociety = await society_collection.Society.findOne({societyName: req.body.societyName});
        
        if(!existingSociety) {
            const user = await user_collection.User.register(
                {
                    validation: 'approved',
                    isAdmin: true,
                    username: req.body.username,
                    societyName: req.body.societyName,
                    flatNumber: req.body.flatNumber,
                    firstName: req.body.firstName,
                    lastName: req.body.lastName,
                    phoneNumber: req.body.phoneNumber
                },
                req.body.password
            );
            
            await new Promise((resolve, reject) => {
                req.login(user, (err) => {
                    if(err) return reject(err);
                    resolve();
                });
            });
            
            // Create new society in collection
            const society = new society_collection.Society({
                societyName: user.societyName,
                societyAddress: {
                    address: req.body.address,
                    city: req.body.city,
                    district: req.body.district,
                    postalCode: req.body.postalCode
                },
                admin: user.username
            });
            
            await society.save();
            res.redirect("/home");
        } else {
            const failureMessage = "Sorry, society is already registered, Please double-check society name.";
            const hrefLink = "/register";
            const secondaryMessage = "Account not created?";
            const hrefSecondaryLink = "/signup";
            const secondaryButton = "Create Account";
            res.render("failure", {
                message: failureMessage,
                href: hrefLink,
                messageSecondary: secondaryMessage,
                hrefSecondary: hrefSecondaryLink,
                buttonSecondary: secondaryButton
            });
        }
    } catch(err) {
        console.error(err);
        res.redirect("/register");
    }
});

app.post("/login", passport.authenticate("local", {
	successRedirect: "/home",
	failureRedirect: "/loginFailure"
}));

app.get("/health", (req, res) => {
    res.status(200).send("Server is running");
});

// Catch-all route for undefined routes
app.use((req, res) => {
    console.log(`404 - Route not found: ${req.method} ${req.url}`);
    res.status(404).send(`
        <html>
        <head><title>404 - Page Not Found</title></head>
        <body>
            <h1>404 - Page Not Found</h1>
            <p>The requested URL <code>${req.method} ${req.url}</code> was not found on this server.</p>
            <p><a href="/">Go to Home</a> | <a href="/flats">Go to Flats</a></p>
        </body>
        </html>
    `);
});

const port = process.env.PORT || 3000;
const server = app.listen(port, () => {
  console.log(`Server started on port ${port}`);
});
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use.`);
    process.exit(1);
  } else {
    console.error('Server error:', err);
  }
});