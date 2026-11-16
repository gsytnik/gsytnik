ARG GO_VERSION=1.27.4
FROM golang:${GO_VERSION}-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /server ./cmd/server

FROM alpine:3.24
RUN apk add --no-cache ca-certificates
RUN apk add --no-cache ca-certificates chromium nss freetype harfbuzz ttf-freefont
COPY --from=build /server /server
EXPOSE 8080
CMD ["/server"]