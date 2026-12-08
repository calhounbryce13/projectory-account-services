/*
Author: Bryce Calhoun
Description: Backend database model for Projectory's frontend
*/



//todo: the model within the MVC design 
//todo: pattern is responsible for handling direct communication 
//todo: with the database. Any mutations or calculations that need 
//todo: to be made should be passed to the controller

import mongoose from 'mongoose';
import 'dotenv/config';

mongoose.connect(
    process.env.MONGODB_CONNECT_STRING,
    { useNewUrlParser: true }
);

const db = mongoose.connection;

db.once("open", ()=>{
    console.log("\nconnected to mongodb database!");
});


////////////////////////////////////////////////////////////////
const Task = new mongoose.Schema({
    task_description: String,
    due_date: Date,
    is_complete: Number
});

const planned_projects = new mongoose.Schema({
    title: String,
    goal: String,
    interest: Number
});

const current_projects = new mongoose.Schema({
    title: String,
    goal: String,
    tasks: [Task],
    is_complete: Number,
    links: [String]
});

const userSchema = new mongoose.Schema({
    email: String,
    password: String,
    passKey: Number,
    current: [current_projects],
    planned: [planned_projects],
    complete: [planned_projects]

});
////////////////////////////////////////////////////////////////

let User = mongoose.model('User', userSchema, 'user-data');

////////////////////////////////////////////////////////////////


(async() => {
    console.log("running update");
    let users = await User.find({});
    users = Array.from(users);
    console.log(users);
    users.forEach(async(userData) => {
        let projects = userData.planned;
        projects = Array.from(projects);
        projects.forEach((userProject) => {
            console.log(userProject.title);
            if(!(userProject.interest)){
                userProject["interest"] = 0;
            }
        });
        await userData.save();
    });
    return;
})();


const create_new_user = async(email, password, passKey)=>{
    const newAccount = new User({email: email, password:password, passKey:passKey, current: [], planned: [], complete:[]});
    try{
        await newAccount.save();
        return true;
    }catch(error){
        console.error(error);
        return false;
    }
}

const add_user_project = async(project, num, user)=>{
    switch(num){
        case 0:
            user.current.push(project);
            break;
        case 1:
            user.planned.push(project);
            break;
        case 2:
            user.complete.push(project);
            break;
    }
    try{
        await user.save();
    }catch(error){
        console.error(error);
        return false;
    }
    return true;
}

const check_existing_user = async(userEmail, find)=>{
    let filter = {email: userEmail};
    try{
        let knownUsers = Array.from(await User.find(filter));
        if(knownUsers.length != 0){
            if(find) return knownUsers;
            return 2;
        }
    }catch(error){
        console.error(error);
        return 0;
    }
    return 1;
}

const get_my_projects = async(email, projectType)=>{
    let user = await check_existing_user(email, true);

    if(projectType == 'current'){
        return user[0].current;
    }
    else if(projectType == 'planned'){
        return user[0].planned;
    }
    else if(projectType == 'complete'){
        return user[0].complete;
    }
}

const add_task_to_existing_project = async(user, task, index)=>{
    const taskObject = {
        task_description: task,
        is_complete: 0
    }

    let myUser = await check_existing_user(user, true);
    myUser[0].current[index].tasks.push(taskObject);
    await myUser[0].save();
}

const get_amounts = async(name) => {
    let user = await check_existing_user(name, true);
    if(user && user.length){
        if(user.length > 0){
            const amounts = [];
            user = user[0];
            amounts.push(user.planned.length);
            amounts.push(user.current.length);
            amounts.push(user.complete.length);
            return amounts;
        }
    }
    return false;

}

const update_password = async(user, newPword) => {
    try{
        await User.findOneAndUpdate({email: user}, {$set : {password: newPword}});
        return true;
    }catch(error){
        console.log(error);
    }
    return false;
};

////////////////////////////////////////////////////////////////

export default { 
                update_password, create_new_user, check_existing_user, 
                add_user_project, get_my_projects, add_task_to_existing_project, 
                get_amounts
                }