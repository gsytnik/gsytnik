package main

import (
	"net/http"
)

const (
	cookieName     = "session"
	cookiePath     = "/"
	cookieHttpOnly = true
)

var cookieSameSite = http.SameSiteLaxMode

type RegisterRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}
