const express = require("express");
const app = express();
const cors = require('cors')
const loginRoute = require('./routes/userLogin')
const registerRoute = require('./routes/userSignUp')
const dbConnection = require('./config/db.config')
const changeUsernameRoute = require('./routes/userChangeUsername')
const forgotRoute = require('./routes/userForgot')
const avatarRoute = require('./routes/userAvatar')
const skillLevelRoute = require('./routes/userSkillLevel')
const skiResortsRoute = require('./routes/skiResorts')
const savedResortsRoute = require('./routes/savedResorts')
const resortCommentsRoute = require('./routes/resortComments')
const resortTerrainRoute = require('./routes/resortTerrain')
const adminReportsRoute = require('./routes/adminReports')
const resortConditionsRoute = require('./routes/resortConditions')

const SERVER_PORT = process.env.PORT || 8081


dbConnection()
app.use(cors({origin: '*'}))
app.use(express.json())
app.use('/user', loginRoute)
app.use('/user', registerRoute)
app.use('/user', changeUsernameRoute)
app.use('/user', forgotRoute)
app.use('/user', avatarRoute)
app.use('/user', skillLevelRoute)
app.use('/ski', skiResortsRoute)
app.use('/resorts', savedResortsRoute)
app.use('/comments', resortCommentsRoute)
app.use('/terrain', resortTerrainRoute)
app.use('/admin', adminReportsRoute)
app.use('/conditions', resortConditionsRoute)

app.listen(SERVER_PORT, (req, res) => {
    console.log(`The backend service is running on port ${SERVER_PORT} and waiting for requests.`);
})
