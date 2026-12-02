/*
Author: Bryce Calhoun
Description: Backend account services REST API/database controller for Projectory's frontend
*/

import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import User from './model.mjs';
import ERRORS from './utils.mjs';


const app = express();
const PORT = process.env.PORT || 3000;
const rounds = 10;

/******************************** MIDDLEWARE ********************************************************************/
app.set('trust proxy', 1); 
app.use(express.json());
app.use(cors({
    origin: "https://calhounbryce13.github.io",
    methods: ['GET', 'POST', 'PUT'],
    credentials: true
}));
app.use(session({
    secret: "something something darkside",
    saveUninitialized: false,
    resave: false,
    proxy: true,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_CONNECT_STRING
    }),
    cookie: {
        httpOnly: true,
        secure: true,
        maxAge: 1000 * 60 * 60 * 24 * 1,    
        sameSite: 'none'
    }
}));


/******************************** ROUTE HANDLERS ********************************************************************/

app.put('/update-password', async(req, res) => {
    const user = req.body["user"];
    const newPword = req.body["newPword"];
    if(user && newPword){
        const hashedPassword = await bcrypt.hash(newPword, 12);
        const result = await User.update_password(user, hashedPassword);
        res.sendStatus(200);
        return;
    }
    res.status(400).json("error: invalid body");
    return;

});

app.get('/server-status', (req, res) => {
    res.status(200).json({"status":"OK"});
});

app.get('/login-status', (req, res)=>{
    if(req.session){
        console.log("\nrequest session data:",req.session);
        if(req.session.loggedIn){
            console.log("USER LOGIN IS CONFIRMED");
            res.status(200).json(true);
            return;
        }
    }
    res.status(200).json(false);
});

app.get('/get-user-email', (req, res)=>{

    try{
        res.status(200).json(req.session.user);
    }catch(error){
        res.status(500).json('null');
    }
});


app.post('/projects-view', async(req, res)=>{
    console.log("\nprojects view endpoint hit!\n");
    let validSession = validate_user_session(req);
    if(!validSession){
        res.status(400).json("invalid request session");
        return;
    }
    let projects = [];
    try{
        projects = await User.get_my_projects(req.session.user, req.body['project-type']);
        res.status(200).json(projects);
    }catch(error){
        console.log(error);
        res.status(500).json("error getting user projects");
    }
});

app.post('/current-projects-generator', async(req, res)=>{
    let validSession = validate_user_session(req);
    if(validSession){
        const email = req.session.user;
        const title = req.body['title'];
        const goal = req.body['goal'];
        if(!(User.duplicate_exists(email, title, "current"))){
            const tasks = [];
            const tasklist = req.body['tasks'];
            for(let i = 0; i < tasklist.length; i++){
                const task_description = tasklist[i]
                let task = {
                    task_description: task_description,
                    due_date: null,
                    is_complete: 0
                }
                tasks.push(task)
            }
            if((goal != "") && (title != "")){
                const project = {
                    title: title,
                    goal: goal,
                    tasks: tasks,
                    is_complete: 0
                };
                try{
                    await User.add_user_project(email, project, 0);
                    res.status(201).json("current project added");
                }catch(error){
                    console.log(error);
                    res.status(500).json({"Error": "Server error creating the project"});
                }
                return;
            }
            res.status(400).json({"Error": "Incomplete body"});
            return;
        }
        res.status(409).json({"Error": "Duplicate exists in the same section"});
        return;
    }
    res.status(401).json({"Error": "Invalid request session"});
    return;

});






























const duplicate_project_exists = function(userAccount, title){
    const userProjects = Array.from(userAccount.planned);
    for(let i = 0; i < userProjects.length; i++){
        if(title == userProjects[i].title.toLowerCase()) return true;
    }
    return false;
}



app.post('/planned-projects-generator', async(req, res)=>{
    let validSession = validate_user_session(req);
    if(validSession){
        const email = req.session.user;
        const title = String(req.body['title']).toLowerCase();
        const goal = String(req.body['goal']).toLowerCase();
        if(title == "" || goal == ""){
            const response = await User.check_existing_user(email, true);
            if(response){
                if(response != 1){
                    const userAccount = response[0];
                    if(!duplicate_project_exists(userAccount, title)){
                        const project = {
                            title: title,
                            goal: goal
                        };
                        if(await User.add_user_project(project, 1, userAccount)){
                            res.sendStatus(201);
                            return;
                        }
                        console.error("planned-projects-generator DBMS error 2");
                        res.sendStatus(502);
                        return;
                    }
                    console.error("planned-projects-generator duplicate project title error");
                    res.sendStatus(403); 
                    return;
                }
                console.error("planned-projects-generator user not found error");
                res.sendStatus(404); 
                return;
            }
            console.error("planned-projects-generator DBMS error 1");
            res.sendStatus(500); 
            return;
        }
        console.error("planned-projects-generator invalid request body error");
        res.sendStatus(400); 
        return;
    }
    console.error("planned-projects-generator invalid session error");
    res.status(401); 
    return;
});





































































app.post('/subtask-generator', (req, res)=>{
    if(req.body && validate_user_session(req)){
        if((req.body['new task']) && (req.body['index'] != null)){
            if((req.body['new task'] != "") && (typeof(req.body['index']) == 'number')){
                User.add_task_to_existing_project(req.session.user, req.body['new task'], req.body['index']);
                res.status(200).json("success!");
                return;
            }
        }
    }
    res.status(400).json({"error": "bad request"});
});

app.get('/get-amounts', async(req, res) => {
    if(req.session){
        if(req.session.user){
            const data = await User.get_amounts(req.session.user);
            if(data){
                res.status(200).json(data);
                return;
            }
            console.error("Get-amounts DBMS ERROR");
            res.status(500).json({'error': 'issue communicating with database'});
            return;
        }
    }
    res.status(400).json({'error': 'invalid session'});
    return;
});


app.post('/logout', (req, res)=>{
    if(req.session){
        if(req.session.loggedIn){
            req.session.destroy((error) => {
                if(error){
                    console.error("DBMS LOGOUT ERROR");
                    res.sendStatus(500);
                    return;
                }
            });
            res.sendStatus(200);
            return;
        }
        console.error("NO ACTIVE LOGIN ON LOGOUT ERROR");
        res.sendStatus(400);
        return;
    }
    console.error("NO SESSION ON LOGOUT ERROR");
    res.sendStatus(401);
    return;
});

app.post('/login', async(req, res)=>{
    if(req.body){
        const userEmail = req.body['userEmail'];
        const plainTextPassword = req.body['userPassword'];
        console.log("LOGIN REQUEST RECIEVED:", userEmail);
        if(userEmail && plainTextPassword){
            let response = await User.check_existing_user(userEmail, true);
            if(response){
                if(response != 1){
                    console.log("EXISTING USER CHECK SUCCESS");
                    let validPassword = await validate_user_password(plainTextPassword, response);
                    if(validPassword){
                        console.log("PASSWORD VALIDATION CHECK SUCCESS");
                        session_start(req, res, userEmail);
                        return;
                    }
                    console.error("INVALID PASSWORD LOGIN ERROR");
                    res.sendStatus(401);
                    return;
                }
                console.error("NON-EXISTING USER LOGIN ERROR");
                res.sendStatus(402);
                return;
            }
            console.error("DBMS LOGIN ERROR");
            res.sendStatus(500);
            return;
        }
        res.sendStatus(400);
        return;
    }
    res.sendStatus(400);
    return;
});

app.post('/registration', async(req, res)=>{
    if(req.body){
        console.log("REGISTRATION REQUEST RECIEVED");
        const email = req.body['userEmail'];
        const password = req.body['userPassword'];
        if(email && password){
            let response = await User.check_existing_user(email, false);
            if(response){
                if(response == 1){
                    setup_user_account(password, email, res);
                    return;
                }
                res.sendStatus(401);
                return;
            }
            res.sendStatus(500);
            return;
        }
        res.sendStatus(400);
        return;
    }
    res.sendStatus(400);
    return;
});


/******************************** HELPER FUNCTIONS ********************************************************************/


const validate_user_session = function(req){
    if(req.session){
        if(req.session.loggedIn && (req.session.user != '')){
            return true;
        }
    }
    return false
}

const session_start = function(req, res, email){
    req.session.loggedIn = true;
    req.session.user = email;
    req.session.save(err => {
        if(err){
            res.sendStatus(500);
            return;
        }
        console.log("STARTING SESSION & RESPONDING STATUS CODE 200 TO THE CLIENT, session object:", req.session);
        res.sendStatus(200);
        return;
    });
}

const validate_user_password = async(plainTextPassword, existingAccount)=>{
    const hashedPassword = existingAccount[0].password;
    try{
        let valid = await bcrypt.compare(plainTextPassword, hashedPassword);
        if(valid) return true;
    }catch(error){
        console.log(error);
    }
    return false;
}

const setup_user_account = async(password, email, res)=>{
    let hashedPassword = await bcrypt.hash(password, rounds);
    const response = await User.create_new_user(email, hashedPassword, rounds);
    if(response){
        res.sendStatus(201);
        console.log("\nNEW USER CREATED:", email);
        return;
    }
    res.sendStatus(500);
    return;
}

/****************************************************************************************************/

app.listen(PORT,()=>{
    console.log(`server listening on port ${PORT}`);
});