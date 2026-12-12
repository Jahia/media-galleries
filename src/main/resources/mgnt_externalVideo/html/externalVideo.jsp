<%@ page language="java" contentType="text/html;charset=UTF-8" %>
<%@ taglib prefix="template" uri="http://www.jahia.org/tags/templateLib" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<%@ taglib prefix="fn" uri="http://java.sun.com/jsp/jstl/functions" %>
<%@ taglib prefix="fmt" uri="http://java.sun.com/jsp/jstl/fmt" %>
<%@ taglib prefix="functions" uri="http://www.jahia.org/tags/functions" %>
<%@ taglib prefix="jcr" uri="http://www.jahia.org/tags/jcr" %>
<%--@elvariable id="currentNode" type="org.jahia.services.content.JCRNodeWrapper"--%>
<%--@elvariable id="out" type="java.io.PrintWriter"--%>
<%--@elvariable id="script" type="org.jahia.services.render.scripting.Script"--%>
<%--@elvariable id="scriptInfo" type="java.lang.String"--%>
<%--@elvariable id="workspace" type="java.lang.String"--%>
<%--@elvariable id="renderContext" type="org.jahia.services.render.RenderContext"--%>
<%--@elvariable id="currentResource" type="org.jahia.services.render.Resource"--%>
<%--@elvariable id="url" type="org.jahia.services.render.URLGenerator"--%>

<c:set var="image" value="${currentNode.properties['videoPoster'].node}"/>

<c:if test="${! empty image}">
    <template:module path='${image.path}' editable='false' view='hidden.contentURL' var="imageUrl"/>
    <template:module path='${image.path}' editable='false' view='hidden.imageSize' var="imageSize"/>
</c:if>

<c:set var="caption" value="${fn:escapeXml(currentNode.properties['jcr:title'].string)}"/>
<c:set var="itemWidth" value="${currentNode.parent.properties['itemWidth'].string}"/>
<c:set var="videoID" value="${currentNode.properties['videoId'].string}"/>
<c:set var="videoSource" value="${fn:toLowerCase(currentNode.properties['videoService'].string)}"/>
<%-- The id goes into URLs, attributes and a script, where no escaping fits every context. Accept only
     the characters of a YouTube, Vimeo or Wistia id, and render no video for any other value. --%>
<c:set var="validVideoId" value="${not empty videoID and functions:matches('[A-Za-z0-9_-]{1,64}', videoID)}"/>
<c:set var="rand">
    <%= java.lang.Math.round(java.lang.Math.random() * 10000) %>
</c:set>
<c:set var="modalId" value="modal-${rand}"/>

<c:choose>
<c:when test="${validVideoId}">
<div class="modal fade" id="${modalId}" tabindex="-1" role="dialog" aria-labelledby="myModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-body mb-0 p-0">
                <c:choose>
                    <c:when test="${videoSource == 'vimeo'}">
                        <c:set var="videoURL" value="https://player.vimeo.com/video/${videoID}"/>
                    </c:when>
                    <c:when test="${videoSource == 'wistia'}">
                        <c:set var="videoURL" value="https://fast.wistia.net/embed/iframe/${videoID}"/>
                    </c:when>
                    <c:otherwise>
                        <c:set var="videoURL" value="https://www.youtube.com/embed/${videoID}"/>
                    </c:otherwise>
                </c:choose>

                <div class="embed-responsive embed-responsive-16by9 z-depth-1-half">
                    <iframe class="embed-responsive-item" src="${videoURL}" allowfullscreen></iframe>
                </div>
            </div>

            <div class="modal-footer justify-content-center">
                <button type="button" class="btn btn-outline-primary btn-rounded btn-md ml-4" data-dismiss="modal">
                    Close
                </button>
            </div>
        </div>
    </div>
</div>

<div class="thumb">
    <a class="video-thumbnail">
        <c:choose>
            <c:when test="${not empty image.url}">
                <img
                    class="img-fluid thumb zoom"
                    src="${fn:escapeXml(image.url)}"
                    itemprop="thumbnail"
                    alt="${caption}"
                    style="width: ${itemWidth}px"
                    data-toggle="modal"
                    data-target="#${modalId}"/>
            </c:when>
            <c:otherwise>
                <c:choose>
                    <c:when test="${videoSource == 'vimeo'}">
                        <img
                            class="img-fluid thumb zoom"
                            srcset="
                                https://vumbnail.com/${videoID}.jpg 640w,
                                https://vumbnail.com/${videoID}_large.jpg 640w,
                                https://vumbnail.com/${videoID}_medium.jpg 200w,
                                https://vumbnail.com/${videoID}_small.jpg 100w"
                            sizes="(max-width: 640px) 100vw, 640px"
                            src="https://vumbnail.com/${videoID}.jpg"
                            itemprop="thumbnail"
                            alt="${caption}"
                            style="width: ${itemWidth}px"
                            data-toggle="modal"
                            data-target="#${modalId}"/>
                    </c:when>
                    <c:when test="${videoSource == 'wistia'}">
                        <img
                            class="img-fluid thumb zoom"
                            data-src="${videoID}"
                            id="wistia-thumbnail-${modalId}"
                            itemprop="thumbnail"
                            alt="${caption}"
                            style="width: ${itemWidth}px"
                            data-toggle="modal"
                            data-target="#${modalId}"/>
                        <script>
                            $(document).ready(function () {
                                // https://wistia.com/support/developers/oembed
                                const thumbnail = $("#wistia-thumbnail-${modalId}");
                                const wistiaID = thumbnail.data("src");
                                const wistiaWidth = 640;
                                const wistiaType = "async_popover";
                                const popoverWidth = 640;
                                const popoverHeight = 350;

                                $.get(
                                    "https://fast.wistia.net/oembed?url=http://home.wistia.com/medias/" +
                                        wistiaID +
                                        "?embedType=" +
                                        wistiaType +
                                        "&videoWidth=900&popoverWidth=" +
                                        popoverWidth +
                                        "&popoverHeight=" +
                                        popoverHeight,
                                    function (data) {
                                        const thumbnailUrl = data.thumbnail_url + "&" + "image_resize=" + wistiaWidth;
                                        thumbnail.attr("src", thumbnailUrl);
                                    }
                                );
                            });
                        </script>
                    </c:when>
                    <c:otherwise>
                        <img
                            class="img-fluid thumb zoom"
                            src="https://img.youtube.com/vi/${videoID}/maxresdefault.jpg"
                            itemprop="thumbnail"
                            alt="${caption}"
                            style="width: ${itemWidth}px"
                            data-toggle="modal"
                            data-target="#${modalId}"/>
                    </c:otherwise>
                </c:choose>
            </c:otherwise>
        </c:choose>
        <figcaption class="figure-caption">${caption}</figcaption>
    </a>
</div>

<script>
    $(function () {
        $('#${modalId}').on('hidden.bs.modal', function () {
            const $iframe = $(this).find("iframe");
            $iframe.attr("src", $iframe.attr("src"));
        });
    });
</script>
</c:when>
<c:when test="${renderContext.editMode}">
<div class="thumb">
    <p class="text-danger"><fmt:message key="mgnt_externalVideo.invalidVideoId"/></p>
    <figcaption class="figure-caption">${caption}</figcaption>
</div>
</c:when>
</c:choose>
