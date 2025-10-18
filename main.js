'use strict'
var log4js = require('log4js')
var http = require('http')
var https = require('https')
var fs = require('fs')

var express = require('express')

var serveIndex = require('serve-index')

var { Server } = require("socket.io")

var USERCOUNT=3

log4js.configure({
    appenders:{
        file:{
            type: 'file',
            filename:'app.log',
            layout:{
                type: 'pattern',
                pattern:'%r %p - %m'
            }
        }
    },
    categories:{
        default:{
            appenders:['file'],
            level:'debug'
        }
    }
})

var logger = log4js.getLogger();

var app = express()

app.use(serveIndex('./public'))
app.use(express.static('./public'))


app.use(function(req,res,next){
    res.header("Access-Control-Allow-Origin","*");
    res.header("Access-Control-Allow-Headers","content-type");
    res.header("Access-Control-Allow-Methods","DELETE,PUT,POST,GET,OPTIONS");
    if(req.method.toLowerCase() === 'options'){
        res.sendStatus(200);
    }else{
        next();
    }
});
var http_server = http.createServer(app)
http_server.listen(8080)

var options = {
    key:fs.readFileSync('./cert/key.pem'),
    cert:fs.readFileSync('./cert/cert.pem')
}

var https_server = https.createServer(options,app);
var io = new Server(https_server, {
    cors: {
        origin: ["http://127.0.0.1:3000", "http://localhost:3000"],
        methods: ["GET", "POST"],
        credentials: true
    }
});

logger.debug('Socket.IO server created with CORS to allow http://127.0.0.1:3000');

io.sockets.on('connection',(socket)=>{
    // 客户端emit message事件,消息会广播到room里
    socket.on("message",(room,data)=>{
        logger.debug('message room:' + room + ',data type:'+data.type)
        socket.to(room).emit('message',room,data)
    })


    socket.on('join',(room)=>{
        socket.join(room)
        var myRoom = io.sockets.adapter.rooms[room]

        var users = (myRoom) ? myRoom.size : 0

        logger.debug('ths user number of room (' + room + ')' + users)

        if(users < USERCOUNT){
           socket.emit('joined',room,socket.id) 

           if(users > 1){
            socket.to(room).emit('otherjoin',room,socket.id)
           }

        }else{
            socket.leave(room)
            socket.emit('full',room,socket.id)
        }
    })


    socket.on('leave',(room)=>{
        socket.leave(room)
        var myRoom = io.sockets.adapter.rooms[room]
        var users = (myRoom) ? myRoom.size : 0
        logger.debug('the user number of room is:'+users)
        socket.to(room).emit('bye',room,socket.id)
        socket.emit('leaved',room,socket.id)
    })
});

https_server.listen(8443)
