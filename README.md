# Solid.js port of Ka1OS external screen app

# Supported

- KaiOS ^2.5.0

Tested on Nokia 2720 Flip with KaiOS 2.5.2.2

# Usage

## Build app
```shell
npm install
npm run build
```

# Pull original app and replace files

```shell
adb pull /system/b2g/webapps/system.gaiamobile.org/ ./system.gaiamobile.org/
```

Replace following files in `system.gaiamobile.org/application.zip`

```
index_remote.html -> index_remote.html
remote/dist/ -> remote/dist/
```

Then push the modified app back to device as local webapp

```shell
adb push ./system.gaiamobile.org /data/local/webapps/
```

Edit `/data/local/webapps/webapps.json`

Find the key `"system.gaiamobile.org"` and change the value of `"basePath"` to `"/data/local/webapps"`

Then reboot device, close flip, and you can see the new external screen.